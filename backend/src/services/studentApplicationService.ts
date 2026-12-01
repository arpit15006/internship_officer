import type { ActorContext } from './context';
import {
  ApplicationModel,
  AdvertisementModel,
  NotificationModel,
  StudentModel,
  UserModel,
} from '../db/models';
import { makeId, nowIso } from '../utils/ids';
import { env } from '../config/env';
import { recordAudit } from './auditService';
import { generateApplicationPdf, readDocument } from './documentService';
import { sendTemplateEmail } from '../email/mailer';
import type { EmailAttachment } from '../email/provider';
import { ConflictError, ForbiddenError, NotFoundError, ValidationError } from '../utils/errors';
import { APPLICATION_TEXT_LIMITS } from '@icmp/shared';

/** Characters a standard PDF font can print (WinAnsi): see documentService.printable. */
const NOT_PRINTABLE = /[^\t\n\r\x20-\x7E\u00A0-\u00FF\u2013\u2014\u2018\u2019\u201C\u201D\u2022\u2026\u20AC]/g;

/**
 * Student-facing writes to the TEC-owned `applications` collection.
 * This is the ONLY place the recruitment pipeline is created; the Student
 * Portal calls it via the TEC API and never writes MongoDB itself.
 * Validation, duplicate checks, workflow status, audit logs and notifications
 * all live here (TEC ownership).
 */

interface CreateInput {
  advertisementId?: string;
  internshipId?: string;
  formData?: unknown;
}

async function resolveApplicant(sub: string) {
  const user = (await UserModel.findOne({ id: sub }).lean()) as Record<string, unknown> | null;
  if (!user) throw new NotFoundError('Student account');
  const studentId = user.studentId as string | undefined;
  const or: Record<string, unknown>[] = [{ userId: sub }];
  if (studentId) {
    or.push({ id: studentId }, { studentId });
  }
  const student = (await StudentModel.findOne({ $or: or }).lean()) as Record<string, unknown> | null;
  return { user, student };
}

export async function createStudentApplication(
  sub: string,
  input: CreateInput,
  actor: ActorContext,
) {
  // Coerce before it reaches a query predicate. This route carries no schema
  // validation, and an object here is evaluated as a Mongo operator — which
  // turned the three distinct error responses into an oracle for enumerating
  // Draft and soft-deleted advertisements.
  const advertisementId = String(input.advertisementId || input.internshipId || '');
  if (!advertisementId) throw new ValidationError('advertisementId is required');

  const ad = (await AdvertisementModel.findOne({ id: advertisementId }).lean()) as Record<
    string,
    unknown
  > | null;
  if (!ad || ad.isDeleted) throw new NotFoundError('Internship');
  if (ad.status !== 'Published') throw new ConflictError('This internship is not accepting applications');

  // Free text: the printed application form is one page in a standard PDF
  // font. Emoji and non-Latin scripts cannot be printed, so they are removed
  // before saving (the form already strips them), then the length is checked.
  if (input.formData && typeof input.formData === 'object') {
    const fd = { ...(input.formData as Record<string, unknown>) };
    for (const [key, max] of Object.entries(APPLICATION_TEXT_LIMITS)) {
      const v = fd[key];
      if (typeof v !== 'string') continue;
      const clean = v.replace(NOT_PRINTABLE, '').trim();
      if (clean.length > max) {
        const label = key === 'tasksCanPerform' ? 'Tasks you can perform' : 'Additional statement';
        throw new ValidationError(`${label} must be at most ${max} characters (it has ${clean.length}).`);
      }
      fd[key] = clean;
    }
    input = { ...input, formData: fd };
  }

  const { user, student } = await resolveApplicant(sub);
  const enrollmentNumber = (student?.enrollmentNumber as string) || '';

  // CGPA bar. The client blocks this too, but a client check is bypassable, so
  // the rule has to hold here as well.
  //
  // Both sides of the comparison are SELF-REPORTED — the form value and the
  // profile value are equally student-editable — so this stops an honest
  // applicant who does not qualify, not one who misstates the number. Real
  // enforcement needs an authoritative academic record the system does not have.
  const minCGPA = typeof ad.minCGPA === 'number' ? ad.minCGPA : null;
  if (minCGPA !== null) {
    const fd = (input.formData ?? {}) as Record<string, unknown>;
    const declared = Number(fd.cgpa ?? student?.cgpa ?? 0);
    if (!Number.isFinite(declared) || declared < minCGPA) {
      throw new ConflictError(
        `This internship requires a minimum CGPA of ${minCGPA}. Your application states ${
          Number.isFinite(declared) ? declared : 'no CGPA'
        }.`,
      );
    }
  }
  const keys = [sub, student?.id, student?.studentId, enrollmentNumber].filter(Boolean) as string[];

  const dupOr: Record<string, unknown>[] = [
    { studentId: { $in: keys } },
    { userId: { $in: keys } },
  ];
  if (enrollmentNumber) dupOr.push({ enrollmentNumber });
  const existing = await ApplicationModel.findOne({ advertisementId, $or: dupOr }).lean();
  if (existing) throw new ConflictError('You have already applied for this internship');

  const now = nowIso();
  const id = makeId('app');
  const studentName = (student?.studentName as string) || (student?.name as string) || (user.name as string);

  const doc = {
    id,
    applicationId: id,
    advertisementId,
    advertisementTitle: ad.title as string,
    studentId: (student?.id as string) || sub,
    userId: sub,
    enrollmentNumber,
    studentName,
    email: (student?.email as string) || (user.email as string),
    phone: (student?.contactNumber as string) || '',
    department: (student?.department as string) || (ad.department as string) || '',
    cgpa: (student?.cgpa as number) || 0,
    status: 'Applied',
    appliedDate: now,
    formData: input.formData ?? null,
    timeline: [
      {
        id: makeId('tl'),
        at: now,
        type: 'status',
        title: 'Applied',
        description: 'Application submitted by student.',
        currentStatus: 'Applied',
      },
    ],
    createdAt: now,
    updatedAt: now,
  };

  try {
    // eslint-disable-next-line @typescript-eslint/no-explicit-any
    await ApplicationModel.create(doc as any);
  } catch (err) {
    // Race-safe backstop: the unique (advertisementId, studentId) index catches
    // a duplicate that slipped past the pre-check above.
    if (err && (err as { code?: number }).code === 11000) {
      throw new ConflictError('You have already applied for this internship');
    }
    throw err;
  }
  await AdvertisementModel.updateOne({ id: advertisementId }, { $inc: { applicationsCount: 1 } });

  await recordAudit({
    actor,
    action: 'APPLICATION_SUBMITTED',
    entity: 'application',
    entityId: id,
    newValue: { advertisementId, status: 'Applied' },
  });

  // Confirmation notification addressed to the applying student.
  await NotificationModel.create({
    id: makeId('notif'),
    recipientId: sub,
    studentId: (student?.id as string) || sub,
    title: 'Application Submitted',
    message: `Your application for "${ad.title}" has been submitted successfully.`,
    type: 'system',
    entityId: id,
    link: null,
    read: false,
    createdAt: now,
    // eslint-disable-next-line @typescript-eslint/no-explicit-any
  } as any).catch(() => undefined);

  // Generate the Application PDF and store only its reference on the document
  // (applications.documents.applicationPdf). Best-effort — never blocks apply.
  const pdfRef = await generateApplicationPdf(doc, actor.userId).catch(() => null);

  // Lifecycle emails (fire-and-forget, never block or fail the apply):
  //  • confirmation to the applying student — with the Application PDF attached
  //  • new-application alert to the Internship Cell inbox
  void (async () => {
    const attachments: EmailAttachment[] = [];
    if (pdfRef) {
      try {
        attachments.push({
          filename: pdfRef.fileName,
          content: await readDocument(pdfRef),
          contentType: 'application/pdf',
        });
      } catch {
        /* attachment is optional — send without it */
      }
    }
    const data = {
      name: studentName,
      role: ad.title as string,
      company: (ad.company as string) || (ad.organization as string) || '',
      department: doc.department,
      enrollmentNumber,
      email: doc.email,
    };
    await sendTemplateEmail({
      to: doc.email,
      toName: studentName,
      template: 'application_submitted',
      data,
      attachments,
      applicationId: id,
      actor,
    });
    // NOTE (college requirement): TEC's inbox receives email ONLY at two
    // milestones — training completed and internship joined — plus
    // reject/terminate alerts. New applications are visible in-portal, so the
    // per-application "new_application" mail to TEC was removed here.
  })();

  return {
    id,
    status: 'Applied' as const,
    advertisementId,
    advertisementTitle: ad.title as string,
    appliedDate: now,
  };
}

export async function withdrawStudentApplication(
  sub: string,
  applicationId: string,
  actor: ActorContext,
) {
  const { student } = await resolveApplicant(sub);
  const keys = [sub, student?.id, student?.studentId, student?.enrollmentNumber].filter(
    Boolean,
  ) as string[];

  const app = (await ApplicationModel.findOne({
    $or: [{ id: applicationId }, { applicationId }],
  }).lean()) as Record<string, unknown> | null;
  if (!app) throw new NotFoundError('Application');

  const owns =
    keys.includes(app.studentId as string) ||
    keys.includes(app.userId as string) ||
    (!!student?.enrollmentNumber && app.enrollmentNumber === student.enrollmentNumber);
  if (!owns) throw new ForbiddenError('You can only withdraw your own application');
  if (((app.status as string) || 'Applied') !== 'Applied') {
    throw new ConflictError('This application can no longer be withdrawn');
  }

  await ApplicationModel.deleteOne({ id: app.id as string });
  if (app.advertisementId) {
    await AdvertisementModel.updateOne(
      { id: app.advertisementId as string },
      { $inc: { applicationsCount: -1 } },
    );
  }

  await recordAudit({
    actor,
    action: 'APPLICATION_WITHDRAWN',
    entity: 'application',
    entityId: app.id as string,
    previousValue: { status: app.status },
  });
}
