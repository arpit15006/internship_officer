import {
  APPLICATION_STATUS,
  type Application,
  type ApplicationQuery,
  type AuditLog,
  type RejectInput,
  type RoundCompleteInput,
  type ShortlistInput,
  type InterviewCompleteInput,
  type ReadyToJoinInput,
} from '@icmp/shared';
import mongoose from 'mongoose';
import { repos } from '../repositories';
import { env } from '../config/env';
import { makeId, nowIso } from '../utils/ids';
import { sanitizeText } from '../utils/sanitize';
import { AppError, NotFoundError } from '../utils/errors';
import { recordAudit } from './auditService';
import { notify } from './notificationService';
import { sendTemplateEmail } from '../email/mailer';
import { internshipCellInbox } from '../email/inbox';
import { renderOfferLetter } from './documentService';
import { logger } from '../config/logger';
import type { ActorContext } from './context';

export interface ApplicationDetail extends Application {
  auditHistory: AuditLog[];
  /** The same student's other applications, newest first, for the officer's side-by-side view. */
  otherApplications: Application[];
}

export async function listApplications(query: ApplicationQuery) {
  return repos.applications.list(query);
}

export async function getApplication(id: string): Promise<ApplicationDetail> {
  const app = await repos.applications.findById(id);
  if (!app) throw new NotFoundError('Application');
  // Round 2 happens in the Coordinator portal, which audits it against the
  // training (started, schedule, evaluation, completed): show those here too,
  // so the officer sees the whole history of the application in one list.
  const trainingIds: string[] = [];
  const db = mongoose.connection.db;
  if (db) {
    const rows = await db
      .collection('trainings')
      .find({ $or: [{ applicationId: id }, { formerApplicationId: id }] })
      .project({ id: 1 })
      .toArray();
    for (const t of rows) if (typeof t.id === 'string' && t.id) trainingIds.push(t.id);
  }
  const lists = await Promise.all([
    repos.audit.listByEntity('application', id),
    ...trainingIds.map((tid) => repos.audit.listByEntity('training', tid)),
  ]);
  const auditHistory = lists
    .flat()
    .sort((a, b) => new Date(b.timestamp).getTime() - new Date(a.timestamp).getTime());

  // The student's other applications (other posts they applied to), found by
  // the student's ids on the stored document with a database filter.
  let otherApplications: Application[] = [];
  if (db) {
    const raw = (await db
      .collection('applications')
      .findOne({ $or: [{ id }, { applicationId: id }] }, { projection: { studentId: 1, userId: 1, enrollmentNumber: 1 } })) as
      | Record<string, unknown>
      | null;
    const or: Record<string, string>[] = [];
    for (const key of ['studentId', 'userId', 'enrollmentNumber']) {
      const v = raw?.[key];
      if (typeof v === 'string' && v.trim()) or.push({ [key]: v });
    }
    if (or.length) {
      const rows = await db.collection('applications').find({ $or: or }).project({ id: 1, applicationId: 1 }).toArray();
      const ids = [...new Set(rows.map((r) => String(r.id ?? r.applicationId ?? '')))].filter((x) => x && x !== app.id);
      if (ids.length) {
        otherApplications = (await repos.applications.findManyByIds(ids))
          .filter((a) => a.id !== app.id)
          .sort((a, b) => String(b.appliedDate).localeCompare(String(a.appliedDate)));
      }
    }
  }
  return { ...app, auditHistory, otherApplications };
}

function timelineEntry(
  type: string,
  title: string,
  description: string,
  by: string,
  role?: string,
  remarks?: string,
  previousStatus?: string,
  currentStatus?: string,
  metadata?: any,
) {
  return {
    id: makeId('tl'),
    at: nowIso(),
    type,
    title,
    description,
    by,
    role: role || 'system',
    remarks: remarks || '',
    previousStatus: previousStatus || '',
    currentStatus: currentStatus || '',
    metadata: metadata || {},
  };
}

// --- Shortlist / Schedule Interview -------------------------------------------
export async function shortlistApplication(
  actor: ActorContext,
  id: string,
  input: ShortlistInput,
): Promise<Application> {
  const app = await repos.applications.findById(id);
  if (!app) throw new NotFoundError('Application');
  
  if (app.status === APPLICATION_STATUS.INTERVIEW_SCHEDULED) return app;

  if (app.status !== APPLICATION_STATUS.APPLIED) {
    throw new AppError('Only applications in Applied status can be scheduled for interviews', 400);
  }

  const interviewDetails = {
    date: input.interviewDate,
    time: input.interviewTime,
    venue: sanitizeText(input.venue),
    remarks: sanitizeText(input.remarks || ''),
  };

  const entry = timelineEntry(
    'interview_scheduled',
    'Interview Scheduled',
    `Scheduled on ${input.interviewDate} ${input.interviewTime} at ${interviewDetails.venue}.`,
    actor.userId,
    actor.role,
    interviewDetails.remarks,
    app.status,
    APPLICATION_STATUS.INTERVIEW_SCHEDULED,
    { interview: interviewDetails }
  );

  const updated = await repos.applications.update(id, {
    status: APPLICATION_STATUS.INTERVIEW_SCHEDULED,
    interviewDetails,
    timeline: [...app.timeline, entry],
  });
  if (!updated) throw new NotFoundError('Application');

  await recordAudit({
    actor,
    action: 'INTERVIEW_SCHEDULED',
    entity: 'application',
    entityId: id,
    previousValue: { status: app.status },
    newValue: { status: APPLICATION_STATUS.INTERVIEW_SCHEDULED, interviewDetails },
  });

  await notify({
    title: 'Interview Scheduled',
    message: `Interview scheduled for ${updated.studentName}.`,
    type: 'interview_scheduled',
    entityId: id,
    link: `/applications/${id}`,
  });

  if (input.notifyStudent) {
    // Owner-placed lifecycle email: interview scheduled → student, with the
    // actual scheduled details. Best-effort, never blocks the transition.
    void sendTemplateEmail({
      to: updated.email,
      toName: updated.studentName,
      template: 'interview_scheduled',
      applicationId: id,
      actor,
      data: {
        name: updated.studentName,
        role: updated.advertisementTitle,
        department: updated.department,
        interviewDate: interviewDetails.date,
        interviewTime: interviewDetails.time,
        venue: interviewDetails.venue,
      },
    });
  }

  return updated;
}

// --- Reject -------------------------------------------------------------------
/** Closed applications the Internship Cell can send back to Shortlisted. */
const UNDOABLE: string[] = [
  APPLICATION_STATUS.REJECTED,
  APPLICATION_STATUS.REJECTED_BY_DEPARTMENT,
  APPLICATION_STATUS.TERMINATED,
];
/** Student notifications for stages the application is reset from. */
const RESET_NOTIFICATION_STATUSES: string[] = [
  APPLICATION_STATUS.SELECTED_FOR_TRAINING,
  APPLICATION_STATUS.TRAINING_IN_PROGRESS,
  APPLICATION_STATUS.TRAINING_COMPLETED,
  APPLICATION_STATUS.READY_TO_JOIN,
  APPLICATION_STATUS.JOINED,
  APPLICATION_STATUS.INTERNSHIP_COMPLETED,
  ...UNDOABLE,
];

/**
 * Undo a rejection — by the Internship Cell, by the department, or a
 * termination. The application goes back to Shortlisted (Interview
 * Scheduled) with its earlier interview date and time, or none if it was
 * rejected before an interview was scheduled, and Round 1 starts again:
 *
 * - the Round 1 result, training department and joining details are cleared;
 * - any training it had is detached (kept as history with `supersededAt`, no
 *   longer linked), so the department can start a fresh one after Round 1.
 *   This is the one write TEC makes to the Coordinator-owned `trainings`;
 * - the student is not told: no email, no notification, and the notices for
 *   the stages it is reset from are removed (the Student portal also hides the
 *   reversed steps from the student's timeline).
 */
export async function undoRejection(actor: ActorContext, id: string): Promise<Application> {
  const app = await repos.applications.findById(id);
  if (!app) throw new NotFoundError('Application');
  if (!UNDOABLE.includes(app.status)) {
    throw new AppError('Only rejected or terminated applications can be restored.', 409);
  }

  const now = nowIso();
  const db = mongoose.connection.db;
  let detachedTrainings = 0;
  if (db) {
    const res = await db.collection('trainings').updateMany({ applicationId: app.id, supersededAt: { $exists: false } }, [
      {
        $set: {
          formerApplicationId: '$applicationId',
          formerStudentId: '$studentId',
          applicationId: null,
          studentId: null,
          supersededAt: now,
          supersededBy: actor.userId,
        },
      },
    ]);
    detachedTrainings = res.modifiedCount;
  }

  const entry = timelineEntry(
    'rejection_undone',
    'Rejection undone',
    app.interviewDetails?.date
      ? `Back in Shortlisted. Interview on ${app.interviewDetails.date}${app.interviewDetails.time ? ` ${app.interviewDetails.time}` : ''}.`
      : 'Back in Shortlisted. No interview date set yet.',
    actor.userId,
    actor.role,
    '',
    app.status,
    APPLICATION_STATUS.INTERVIEW_SCHEDULED,
    {
      undone: app.status,
      previousRejection: app.rejection ?? null,
      previousAssignedDepartment: app.assignedDepartment ?? null,
      detachedTrainings,
    },
  );
  const updated = await repos.applications.update(id, {
    status: APPLICATION_STATUS.INTERVIEW_SCHEDULED,
    rejection: null,
    assignedDepartment: null,
    interviewResult: null,
    joiningDetails: null,
    trainingId: null,
    timeline: [...app.timeline, entry],
  } as Partial<Application>);
  if (!updated) throw new NotFoundError('Application');

  // Take back the student's notices for the stages this resets.
  try {
    await db
      ?.collection('notifications')
      .deleteMany({ applicationId: id, status: { $in: RESET_NOTIFICATION_STATUSES } });
  } catch (err) {
    logger.warn('Could not remove the reset notifications', { err, applicationId: id });
  }

  await recordAudit({
    actor,
    action: 'APPLICATION_REJECTION_UNDONE',
    entity: 'application',
    entityId: id,
    previousValue: { status: app.status, rejection: app.rejection ?? null, assignedDepartment: app.assignedDepartment ?? null },
    newValue: { status: APPLICATION_STATUS.INTERVIEW_SCHEDULED, interviewDetails: app.interviewDetails ?? null, detachedTrainings },
  });
  await notify({
    title: 'Rejection undone',
    message: `${updated.studentName} is back in Shortlisted.`,
    type: 'shortlist',
    entityId: id,
    link: `/applications/${id}`,
  });
  return updated;
}

/** Undo several rejections; ones that cannot be undone are skipped. */
export async function bulkUndoRejection(actor: ActorContext, ids: string[]): Promise<{ updated: number }> {
  let updated = 0;
  for (const id of ids) {
    try {
      await undoRejection(actor, id);
      updated += 1;
    } catch (err) {
      logger.warn('Bulk undo skipped an application', { err, applicationId: id });
    }
  }
  return { updated };
}

export async function rejectApplication(
  actor: ActorContext,
  id: string,
  input: RejectInput,
): Promise<Application> {
  const app = await repos.applications.findById(id);
  if (!app) throw new NotFoundError('Application');

  if (app.status === APPLICATION_STATUS.REJECTED) return app;

  const detail = sanitizeText(input.detail ?? '');
  const rejection = {
    reason: input.reason,
    detail,
    rejectedAt: nowIso(),
    rejectedBy: actor.userId,
  };
  const entry = timelineEntry(
    'rejected',
    'Rejected',
    `Reason: ${input.reason}${detail ? ` — ${detail}` : ''}`,
    actor.userId,
    actor.role,
    detail,
    app.status,
    APPLICATION_STATUS.REJECTED,
    { rejection: { reason: input.reason, detail } }
  );
  const updated = await repos.applications.update(id, {
    status: APPLICATION_STATUS.REJECTED,
    rejection,
    timeline: [...app.timeline, entry],
  });
  if (!updated) throw new NotFoundError('Application');

  await recordAudit({
    actor,
    action: 'APPLICATION_REJECTED',
    entity: 'application',
    entityId: id,
    previousValue: { status: app.status },
    newValue: { status: APPLICATION_STATUS.REJECTED, rejection },
  });
  await notify({
    title: 'Student rejected',
    message: `${updated.studentName} was rejected (${input.reason}).`,
    type: 'rejection',
    entityId: id,
    link: `/applications/${id}`,
  });

  if (input.notifyStudent) {
    void sendTemplateEmail({
      to: updated.email,
      toName: updated.studentName,
      template: 'rejection',
      applicationId: id,
      actor,
      data: {
        name: updated.studentName,
        role: updated.advertisementTitle,
        department: updated.postDepartment || updated.department,
      },
    });
  }

  return updated;
}

// --- Complete Interview -------------------------------------------------------
export async function completeInterview(
  actor: ActorContext,
  id: string,
  input: InterviewCompleteInput,
): Promise<Application> {
  const app = await repos.applications.findById(id);
  if (!app) throw new NotFoundError('Application');

  if (app.status === APPLICATION_STATUS.SELECTED_FOR_TRAINING) return app;

  if (app.status !== APPLICATION_STATUS.INTERVIEW_SCHEDULED) {
    throw new AppError('Only applications with scheduled interviews can be completed', 400);
  }

  // At Round 1 the Internship Cell picks the ONE department this student trains
  // in, from every administrative department (the ad no longer fixes it). That
  // choice is the student's post department from here on.
  const db = mongoose.connection.db;
  const assignedDepartment = sanitizeText(input.assignedDepartment);
  if (db) {
    const dept = await db.collection('departments').findOne({
      name: assignedDepartment,
      isDeleted: { $ne: true },
      status: { $ne: 'archived' },
    });
    if (!dept) throw new AppError(`"${assignedDepartment}" is not an active department.`, 400);
  }

  const interviewResult = {
    result: sanitizeText(input.result),
    remarks: sanitizeText(input.remarks || ''),
    recommendation: sanitizeText(input.recommendation),
    decision: sanitizeText(input.decision),
    completedAt: nowIso(),
    completedBy: actor.userId,
  };

  const entry = timelineEntry(
    'selected_for_training',
    'Selected for Round 2',
    'Round 1 Complete.',
    actor.userId,
    actor.role,
    interviewResult.remarks,
    app.status,
    APPLICATION_STATUS.SELECTED_FOR_TRAINING,
    { interviewResult }
  );

  const updated = await repos.applications.update(id, {
    status: APPLICATION_STATUS.SELECTED_FOR_TRAINING,
    interviewResult,
    assignedDepartment,
    timeline: [...app.timeline, entry],
  });
  if (!updated) throw new NotFoundError('Application');

  await recordAudit({
    actor,
    action: 'INTERVIEW_COMPLETED',
    entity: 'application',
    entityId: id,
    previousValue: { status: app.status },
    newValue: { status: APPLICATION_STATUS.SELECTED_FOR_TRAINING, interviewResult, assignedDepartment },
  });

  await notify({
    title: 'Round 1 Complete',
    message: `${updated.studentName} selected for Round 2.`,
    type: 'interview_completed',
    entityId: id,
    link: `/applications/${id}`,
  });

  // Owner-placed lifecycle email: selected for training → student.
  void sendTemplateEmail({
    to: updated.email,
    toName: updated.studentName,
    template: 'selected_for_training',
    applicationId: id,
    actor,
    data: {
      name: updated.studentName,
      role: updated.advertisementTitle,
      department: assignedDepartment,
    },
  });

  return updated;
}

// --- Ready To Join ------------------------------------------------------------
export async function readyToJoinApplication(
  actor: ActorContext,
  id: string,
  input: ReadyToJoinInput,
): Promise<Application> {
  const app = await repos.applications.findById(id);
  if (!app) throw new NotFoundError('Application');

  if (app.status === APPLICATION_STATUS.READY_TO_JOIN) return app;

  if (app.status !== APPLICATION_STATUS.TRAINING_COMPLETED) {
    throw new AppError('Only applications that completed training can transition to Ready To Join', 400);
  }

  if (!app.trainingRecord) {
    throw new AppError('No training record found for this application', 400);
  }
  const tr = app.trainingRecord;
  if (tr.status.toUpperCase() !== 'COMPLETED') {
    throw new AppError('Training is not marked COMPLETED', 400);
  }
  if (!tr.feedback) {
    throw new AppError('Training feedback is missing', 400);
  }
  if (tr.attendance == null) {
    throw new AppError('Training attendance rating is missing', 400);
  }
  if (!tr.recommendation) {
    throw new AppError('Training recommendation is missing', 400);
  }

  const joiningDetails = {
    startDate: input.startDate,
    joiningTime: input.joiningTime,
    reportingVenue: sanitizeText(input.reportingVenue),
    reportingInstructions: sanitizeText(input.reportingInstructions),
    offerLetterNotes: sanitizeText(input.offerLetterNotes),
    offerLetterSentAt: nowIso(),
  };

  const entry = timelineEntry(
    'ready_to_join',
    'Ready To Join',
    `Joining confirmed on ${input.startDate} at ${joiningDetails.reportingVenue}.`,
    actor.userId,
    actor.role,
    joiningDetails.offerLetterNotes,
    app.status,
    APPLICATION_STATUS.READY_TO_JOIN,
    { joining: joiningDetails }
  );

  const updated = await repos.applications.update(id, {
    status: APPLICATION_STATUS.READY_TO_JOIN,
    joiningDetails,
    timeline: [...app.timeline, entry],
  });
  if (!updated) throw new NotFoundError('Application');

  await recordAudit({
    actor,
    action: 'READY_TO_JOIN',
    entity: 'application',
    entityId: id,
    previousValue: { status: app.status },
    newValue: { status: APPLICATION_STATUS.READY_TO_JOIN, joiningDetails },
  });

  await notify({
    title: 'Ready To Join',
    message: `${updated.studentName} marked Ready To Join.`,
    type: 'ready_to_join',
    entityId: id,
    link: `/applications/${id}`,
  });

  // Generate the offer-letter PDF and email it to the student. Best-effort and
  // fire-and-forget: an email failure never blocks the Ready-To-Join action.
  void (async () => {
    try {
      if (!updated.email) return;
      const bytes = await renderOfferLetter(updated as unknown as Record<string, unknown>);
      await sendTemplateEmail({
        to: updated.email,
        toName: updated.studentName,
        template: 'offer_letter',
        data: {
          name: updated.studentName,
          role: updated.advertisementTitle,
          department: updated.assignedDepartment || updated.department,
          joiningDate: input.startDate,
        },
        attachments: [
          {
            filename: `Offer_Letter_${updated.enrollmentNumber || updated.id}.pdf`,
            content: Buffer.from(bytes),
            contentType: 'application/pdf',
          },
        ],
        applicationId: updated.id,
        actor,
      });
    } catch (err) {
      logger.error('offer_letter email failed', { err, applicationId: id });
    }
  })();

  return updated;
}

// --- Mark Joined (student physically onboards for the internship) -------------
export async function markJoined(actor: ActorContext, id: string): Promise<Application> {
  const app = await repos.applications.findById(id);
  if (!app) throw new NotFoundError('Application');
  if (app.status === APPLICATION_STATUS.JOINED) return app;
  if (app.status !== APPLICATION_STATUS.READY_TO_JOIN) {
    throw new AppError('Only Ready To Join candidates can be marked as joined', 400);
  }
  const entry = timelineEntry(
    'joined',
    'Joined',
    'Student onboarded — internship started.',
    actor.userId,
    actor.role,
    '',
    app.status,
    APPLICATION_STATUS.JOINED,
  );
  const updated = await repos.applications.update(id, {
    status: APPLICATION_STATUS.JOINED,
    timeline: [...app.timeline, entry],
  });
  if (!updated) throw new NotFoundError('Application');
  await recordAudit({
    actor,
    action: 'APPLICATION_JOINED' as never,
    entity: 'application',
    entityId: id,
    previousValue: { status: app.status },
    newValue: { status: APPLICATION_STATUS.JOINED },
  });
  await notify({
    title: 'Student joined',
    message: `${updated.studentName} has joined the internship.`,
    type: 'system',
    entityId: id,
    link: `/applications/${id}`,
  });
  // TEC inbox milestone email #2 (college rule): student onboarded/joined.
  void sendTemplateEmail({
    to: await internshipCellInbox(),
    toName: 'Internship Cell',
    template: 'student_joined',
    applicationId: id,
    actor,
    data: {
      name: updated.studentName,
      enrollmentNumber: updated.enrollmentNumber,
      role: updated.advertisementTitle,
      department: (updated as { assignedDepartment?: string | null }).assignedDepartment ?? updated.department,
    },
  });
  return updated;
}

// --- Terminate (after joining; TEC-side action) ------------------------------
export async function terminateApplication(
  actor: ActorContext,
  id: string,
  input: { reason: string },
): Promise<Application> {
  const app = await repos.applications.findById(id);
  if (!app) throw new NotFoundError('Application');
  if (app.status === APPLICATION_STATUS.TERMINATED) return app;
  if (app.status !== APPLICATION_STATUS.JOINED) {
    throw new AppError('Only joined internships can be terminated', 400);
  }

  const reason = sanitizeText(input.reason);
  const termination = { reason, terminatedAt: nowIso(), terminatedBy: actor.userId, byRole: actor.role ?? 'internship_cell' };
  const entry = timelineEntry(
    'terminated',
    'Terminated',
    `Internship terminated by ${actor.userName} (Internship Cell). Reason: ${reason}`,
    actor.userId,
    actor.role,
    reason,
    app.status,
    APPLICATION_STATUS.TERMINATED,
    { termination },
  );
  const updated = await repos.applications.update(id, {
    status: APPLICATION_STATUS.TERMINATED,
    termination,
    timeline: [...app.timeline, entry],
  });
  if (!updated) throw new NotFoundError('Application');

  await recordAudit({
    actor,
    action: 'APPLICATION_TERMINATED' as never,
    entity: 'application',
    entityId: id,
    previousValue: { status: app.status },
    newValue: { status: APPLICATION_STATUS.TERMINATED, termination },
  });
  // In-portal notifications: TEC feed + the department coordinator's feed
  // (the coordinator portal reads notifications by assignedDepartment).
  await notify({
    title: 'Internship terminated',
    message: `${updated.studentName}'s internship was terminated. Reason: ${reason}`,
    type: 'terminated',
    entityId: id,
    link: `/applications/${id}`,
  });
  const db = mongoose.connection.db;
  const dept = (updated as { assignedDepartment?: string | null }).assignedDepartment;
  if (db && dept) {
    await db.collection('notifications').insertOne({
      id: makeId('ntf'),
      assignedDepartment: dept,
      type: 'terminated',
      title: 'Internship terminated',
      message: `${updated.studentName}'s internship was terminated by the Internship Cell. Reason: ${reason}`,
      read: false,
      createdAt: nowIso(),
    });
  }

  // Emails — student, the TEC inbox, and the department coordinator. The spec
  // requires all three parties to be told regardless of who initiated, and a
  // termination alert is one of the few mails the TEC inbox still receives.
  void sendTemplateEmail({
    to: updated.email,
    toName: updated.studentName,
    template: 'terminated',
    applicationId: id,
    actor,
    data: {
      name: updated.studentName,
      role: updated.advertisementTitle,
      department: dept ?? updated.department,
      terminatedBy: 'Internship Cell',
      reason,
      studentName: updated.studentName,
    },
  });
  void sendTemplateEmail({
    to: await internshipCellInbox(),
    toName: 'Internship Cell',
    template: 'terminated',
    applicationId: id,
    actor,
    data: {
      name: 'Internship Cell',
      role: updated.advertisementTitle,
      department: dept ?? updated.department,
      terminatedBy: 'Internship Cell',
      reason,
      studentName: updated.studentName,
    },
  });
  if (db && dept) {
    const coord = (await db
      .collection('users')
      .findOne({ role: 'coordinator', department: dept, isDeleted: { $ne: true } })) as
      | { email?: string; name?: string }
      | null;
    if (coord?.email) {
      void sendTemplateEmail({
        to: coord.email,
        toName: coord.name ?? 'Coordinator',
        template: 'terminated',
        applicationId: id,
        actor,
        data: {
          name: coord.name ?? 'Coordinator',
          role: updated.advertisementTitle,
          department: dept,
          terminatedBy: 'Internship Cell',
          reason,
          studentName: updated.studentName,
        },
      });
    }
  }

  return updated;
}

// --- Complete Internship (after joining; TEC-side action) --------------------
// The department coordinator has an equivalent command-write in its own portal;
// whichever side completes first, all three parties (student, TEC, department
// coordinator) are notified. The certificate is issued physically by the TEC
// office — no digital issuance.
export async function completeInternship(
  actor: ActorContext,
  id: string,
  input: { remarks: string },
): Promise<Application> {
  const app = await repos.applications.findById(id);
  if (!app) throw new NotFoundError('Application');
  if (app.status === APPLICATION_STATUS.INTERNSHIP_COMPLETED) return app;
  if (app.status !== APPLICATION_STATUS.JOINED) {
    throw new AppError('Only joined internships can be marked completed', 400);
  }

  const remarks = sanitizeText(input.remarks);
  const completion = { remarks, completedAt: nowIso(), completedBy: actor.userId, byRole: actor.role ?? 'internship_cell' };
  const entry = timelineEntry(
    'internship_completed',
    'Internship Completed',
    `Internship completed — marked by ${actor.userName} (Internship Cell). Remarks: ${remarks}`,
    actor.userId,
    actor.role,
    remarks,
    app.status,
    APPLICATION_STATUS.INTERNSHIP_COMPLETED,
    { completion },
  );
  const updated = await repos.applications.update(id, {
    status: APPLICATION_STATUS.INTERNSHIP_COMPLETED,
    internshipCompletion: completion,
    timeline: [...app.timeline, entry],
  } as never);
  if (!updated) throw new NotFoundError('Application');

  await recordAudit({
    actor,
    action: 'APPLICATION_INTERNSHIP_COMPLETED' as never,
    entity: 'application',
    entityId: id,
    previousValue: { status: app.status },
    newValue: { status: APPLICATION_STATUS.INTERNSHIP_COMPLETED, completion },
  });

  // In-portal notifications: TEC feed + the department coordinator's feed.
  await notify({
    title: 'Internship completed',
    message: `${updated.studentName}'s internship was completed. Remarks: ${remarks}`,
    type: 'internship_completed' as never,
    entityId: id,
    link: `/applications/${id}`,
  });
  const db = mongoose.connection.db;
  const dept = (updated as { assignedDepartment?: string | null }).assignedDepartment;
  if (db && dept) {
    await db.collection('notifications').insertOne({
      id: makeId('ntf'),
      assignedDepartment: dept,
      type: 'internship_completed',
      title: 'Internship completed',
      message: `${updated.studentName}'s internship was marked completed by the Internship Cell. Remarks: ${remarks}`,
      read: false,
      createdAt: nowIso(),
    });
  }

  // Emails — student + the department coordinator (both always informed).
  void sendTemplateEmail({
    to: updated.email,
    toName: updated.studentName,
    template: 'internship_completed',
    applicationId: id,
    actor,
    data: {
      name: updated.studentName,
      role: updated.advertisementTitle,
      department: dept ?? updated.department,
      completedBy: 'Internship Cell',
      remarks,
      studentName: updated.studentName,
    },
  });
  if (db && dept) {
    const coord = (await db
      .collection('users')
      .findOne({ role: 'coordinator', department: dept, isDeleted: { $ne: true } })) as
      | { email?: string; name?: string }
      | null;
    if (coord?.email) {
      void sendTemplateEmail({
        to: coord.email,
        toName: coord.name ?? 'Coordinator',
        template: 'internship_completed',
        applicationId: id,
        actor,
        data: {
          name: coord.name ?? 'Coordinator',
          studentName: updated.studentName,
          role: updated.advertisementTitle,
          department: dept,
          completedBy: 'Internship Cell',
          remarks,
        },
      });
    }
  }

  return updated;
}

// --- Legacy Complete Round 1 (fallback support) -----------------------------
export async function completeRound1(
  actor: ActorContext,
  id: string,
  input: RoundCompleteInput,
): Promise<Application> {
  // Translate legacy completeRound1 call to completeInterview call internally
  return completeInterview(actor, id, {
    result: 'Pass',
    remarks: input.remarks,
    recommendation: 'Completed Round 1',
    decision: 'Progress to Training',
    // Legacy route predates department routing — validated downstream.
    assignedDepartment: '',
  });
}

// --- Bulk helpers -------------------------------------------------------------
export async function bulkShortlist(
  actor: ActorContext,
  ids: string[],
  options: { note?: string } = {},
): Promise<{ updated: number }> {
  let updated = 0;
  // Calculate a default schedule: 7 days from now at 10:00 AM at cell office
  const defaultDate = new Date(Date.now() + 7 * 24 * 60 * 60 * 1000).toISOString().slice(0, 10);
  const defaultInput: ShortlistInput = {
    interviewDate: defaultDate,
    interviewTime: '10:00 AM',
    venue: 'Internship Cell Office',
    remarks: options.note || 'Bulk scheduled interview.',
    notifyStudent: true,
  };
  
  for (const id of ids) {
    try {
      await shortlistApplication(actor, id, defaultInput);
      updated += 1;
    } catch {
      // skip invalid ids — surface count to the caller
    }
  }
  return { updated };
}

export async function bulkReject(
  actor: ActorContext,
  ids: string[],
  input: RejectInput,
): Promise<{ updated: number }> {
  let updated = 0;
  for (const id of ids) {
    try {
      await rejectApplication(actor, id, input);
      updated += 1;
    } catch {
      // skip
    }
  }
  return { updated };
}
