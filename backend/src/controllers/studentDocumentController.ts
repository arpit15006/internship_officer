import type { Request, Response } from 'express';
import { ApplicationModel } from '../db/models';
import {
  readDocument,
  generateApplicationPdf,
  generateOfferLetter,
  type DocumentType,
  type DocumentRef,
} from '../services/documentService';
import { AppError, ForbiddenError, NotFoundError, UnauthorizedError } from '../utils/errors';

// Completion certificates are issued PHYSICALLY by the Internship Cell office
// (college rule) — there is deliberately no digital certificate here.
const TYPE_MAP: Record<string, DocumentType> = {
  'application-pdf': 'applicationPdf',
  'offer-letter': 'offerLetter',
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

  // The application form and offer letter are derived purely from the
  // (possibly updated) application data, so they are always regenerated to
  // reflect the latest layout and values.
  if (!ref || type === 'applicationPdf' || type === 'offerLetter') {
    const status = String(app.status || '');
    if (type === 'applicationPdf') {
      ref = await generateApplicationPdf(app, sub);
    } else if (
      type === 'offerLetter' &&
      ['Ready To Join', 'Joined', 'Internship Completed'].includes(status)
    ) {
      ref = await generateOfferLetter(app, sub);
    } else {
      throw new AppError('This document is not available yet.', 404);
    }
  }

  const buffer = await readDocument(ref);

  res.setHeader('Content-Type', 'application/pdf');
  res.setHeader('Content-Disposition', `attachment; filename="${ref.fileName}"`);
  res.send(buffer);
}
