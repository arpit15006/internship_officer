import type { Request, Response } from 'express';
import { ApplicationModel } from '../db/models';
import {
  readDocument,
  generateApplicationPdf,
  generateOfferLetter,
  generateCompletionCertificate,
  type DocumentType,
  type DocumentRef,
} from '../services/documentService';
import { sendTemplateEmail } from '../email/mailer';
import { AppError, ForbiddenError, NotFoundError, UnauthorizedError } from '../utils/errors';

const TYPE_MAP: Record<string, DocumentType> = {
  'application-pdf': 'applicationPdf',
  'offer-letter': 'offerLetter',
  'completion-certificate': 'completionCertificate',
};

/**
 * GET /api/applications/:id/documents/:type  (student-authenticated)
 * Streams a generated PDF. References/metadata live on applications.documents{};
 * the binary lives on disk. Generates lazily when the workflow state allows.
 */
export async function download(req: Request, res: Response) {
  if (!req.studentAuth) throw new UnauthorizedError();
  const type = TYPE_MAP[req.params.type];
  if (!type) throw new NotFoundError('Document');

  const app = (await ApplicationModel.findOne({
    $or: [{ id: req.params.id }, { applicationId: req.params.id }],
  }).lean()) as Record<string, unknown> | null;
  if (!app) throw new NotFoundError('Application');

  const sub = req.studentAuth.sub;
  if (app.userId !== sub && app.studentId !== sub) {
    throw new ForbiddenError('You can only download your own documents');
  }

  const docs = (app.documents as Record<string, DocumentRef>) || {};
  let ref = docs[type];
  const wasMissing = !ref;

  // The application form and offer letter are derived purely from the
  // (possibly updated) application data, so they are always regenerated to
  // reflect the latest layout and values. The completion certificate stays
  // cached as a one-time issued artifact.
  if (!ref || type === 'applicationPdf' || type === 'offerLetter') {
    const status = String(app.status || '');
    if (type === 'applicationPdf') {
      ref = await generateApplicationPdf(app, sub);
    } else if (type === 'offerLetter' && ['Ready To Join', 'Joined'].includes(status)) {
      ref = await generateOfferLetter(app, sub);
    } else if (type === 'completionCertificate' && status === 'Joined') {
      ref = await generateCompletionCertificate(app, sub);
    } else {
      throw new AppError('This document is not available yet.', 404);
    }
  }

  const buffer = await readDocument(ref);

  // First-time issuance of the completion certificate → email it to the student
  // with the certificate PDF attached. Best-effort; never blocks the download.
  if (type === 'completionCertificate' && wasMissing && app.email) {
    void sendTemplateEmail({
      to: String(app.email),
      toName: String(app.studentName ?? ''),
      template: 'completion_certificate',
      applicationId: String(app.id ?? app.applicationId ?? ''),
      attachments: [{ filename: ref.fileName, content: buffer, contentType: 'application/pdf' }],
      data: {
        name: String(app.studentName ?? ''),
        role: String(app.advertisementTitle ?? ''),
        department: String(app.department ?? ''),
      },
    });
  }

  res.setHeader('Content-Type', 'application/pdf');
  res.setHeader('Content-Disposition', `attachment; filename="${ref.fileName}"`);
  res.send(buffer);
}
