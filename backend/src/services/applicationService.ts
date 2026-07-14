import type {
  Application,
  ApplicationQuery,
  AuditLog,
  RejectInput,
  RoundCompleteInput,
} from '@icmp/shared';
import { repos } from '../repositories';
import { makeId, nowIso } from '../utils/ids';
import { sanitizeText } from '../utils/sanitize';
import { AppError, NotFoundError } from '../utils/errors';
import { recordAudit } from './auditService';
import { notify } from './notificationService';
import { autoNotifyStudent, forwardToCoordinator } from './emailService';
import type { ActorContext } from './context';

export interface ApplicationDetail extends Application {
  auditHistory: AuditLog[];
}

export async function listApplications(query: ApplicationQuery) {
  return repos.applications.list(query);
}

export async function getApplication(id: string): Promise<ApplicationDetail> {
  const app = await repos.applications.findById(id);
  if (!app) throw new NotFoundError('Application');
  const auditHistory = await repos.audit.listByEntity('application', id);
  return { ...app, auditHistory };
}

function timelineEntry(
  type: string,
  title: string,
  description: string,
  by: string,
) {
  return {
    id: makeId('tl'),
    at: nowIso(),
    type,
    title,
    description,
    by,
  };
}

// --- Shortlist ----------------------------------------------------------------
interface ShortlistOptions {
  note?: string;
  notifyStudent?: boolean;
  forwardToCoordinator?: boolean;
}

export async function shortlistApplication(
  actor: ActorContext,
  id: string,
  options: ShortlistOptions = {},
): Promise<Application> {
  const { note = '', notifyStudent = false, forwardToCoordinator: forward = false } = options;
  const app = await repos.applications.findById(id);
  if (!app) throw new NotFoundError('Application');
  if (app.status === 'Shortlisted') return app; // idempotent

  const entry = timelineEntry(
    'shortlisted',
    'Shortlisted',
    note ? sanitizeText(note) : 'Application shortlisted for the next round.',
    actor.userId,
  );
  const updated = await repos.applications.update(id, {
    status: 'Shortlisted',
    timeline: [...app.timeline, entry],
  });
  if (!updated) throw new NotFoundError('Application');

  await recordAudit({
    actor,
    action: 'APPLICATION_SHORTLISTED',
    entity: 'application',
    entityId: id,
    previousValue: { status: app.status },
    newValue: { status: 'Shortlisted' },
  });
  await notify({
    title: 'Student shortlisted',
    message: `${updated.studentName} was shortlisted.`,
    type: 'shortlist',
    entityId: id,
    link: `/applications/${id}`,
  });

  // Auto-emails (opt-in) — forward to the coordinator authority and/or notify the student.
  if (forward) await forwardToCoordinator(actor, updated);
  if (notifyStudent) await autoNotifyStudent(actor, updated, 'shortlist');

  return updated;
}

// --- Reject -------------------------------------------------------------------
export async function rejectApplication(
  actor: ActorContext,
  id: string,
  input: RejectInput,
): Promise<Application> {
  const app = await repos.applications.findById(id);
  if (!app) throw new NotFoundError('Application');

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
  );
  const updated = await repos.applications.update(id, {
    status: 'Rejected',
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
    newValue: { status: 'Rejected', rejection },
  });
  await notify({
    title: 'Student rejected',
    message: `${updated.studentName} was rejected (${input.reason}).`,
    type: 'rejection',
    entityId: id,
    link: `/applications/${id}`,
  });

  if (input.notifyStudent) await autoNotifyStudent(actor, updated, 'rejection');

  return updated;
}

// --- Round 1 completion -------------------------------------------------------
export async function completeRound1(
  actor: ActorContext,
  id: string,
  input: RoundCompleteInput,
): Promise<Application> {
  const app = await repos.applications.findById(id);
  if (!app) throw new NotFoundError('Application');
  if (app.status !== 'Shortlisted' && app.status !== 'Round1Completed') {
    throw new AppError(
      'Only shortlisted applications can be marked as Round 1 completed',
      400,
    );
  }

  const roundOne = {
    date: input.date,
    time: input.time,
    venue: sanitizeText(input.venue),
    contactPerson: sanitizeText(input.contactPerson),
    remarks: sanitizeText(input.remarks),
    completedAt: nowIso(),
    completedBy: actor.userId,
  };
  const entry = timelineEntry(
    'round1',
    'Round 1 Completed',
    `Held on ${input.date} ${input.time} at ${roundOne.venue}. Contact: ${roundOne.contactPerson}. ${roundOne.remarks}`,
    actor.userId,
  );
  const updated = await repos.applications.update(id, {
    status: 'Round1Completed',
    roundOne,
    timeline: [...app.timeline, entry],
  });
  if (!updated) throw new NotFoundError('Application');

  await recordAudit({
    actor,
    action: 'ROUND_COMPLETED',
    entity: 'application',
    entityId: id,
    previousValue: { status: app.status },
    newValue: { status: 'Round1Completed', roundOne },
  });
  await notify({
    title: 'Round 1 completed',
    message: `Round 1 marked complete for ${updated.studentName}.`,
    type: 'round',
    entityId: id,
    link: `/applications/${id}`,
  });

  if (input.notifyStudent) await autoNotifyStudent(actor, updated, 'round_completion');

  return updated;
}

// --- Bulk helpers -------------------------------------------------------------
export async function bulkShortlist(
  actor: ActorContext,
  ids: string[],
  options: ShortlistOptions = {},
): Promise<{ updated: number }> {
  let updated = 0;
  for (const id of ids) {
    try {
      await shortlistApplication(actor, id, options);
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
