import mongoose from 'mongoose';
import { logger } from '../config/logger';
import { emitChange } from './io';
import { invalidateApplications } from '../repositories/mongo/applicationRepo';

/** Collections the shared applications copy is built from (applicationRepo). */
const APPLICATION_SOURCES = new Set([
  'applications', 'studentApplications', 'internshipApplications',
  'students', 'studentProfiles',
  'trainings', 'training',
  'advertisements', 'internships', 'postedInternships',
]);
import { sendTemplateEmail } from '../email/mailer';
import { internshipCellInbox } from '../email/inbox';
import { makeId } from '../utils/ids';

/**
 * Watch the shared collections this portal cares about and broadcast a
 * `data:changed` event on every write — regardless of WHICH of the four apps
 * made it. This is what makes cross-portal sync truly real-time: a write by the
 * Student/Coordinator/Admin portals lands in Mongo and instantly pushes here.
 *
 * Uses a single database-level change stream (one connection) filtered to the
 * collections of interest, so it scales without one stream per collection.
 */
const WATCHED = new Set([
  'applications', 'studentApplications', 'internshipApplications',
  'advertisements', 'internships', 'postedInternships',
  'notifications', 'alerts', 'messages',
  'emailLogs', 'mailLogs',
  'students', 'studentProfiles',
  'auditLogs', 'activityLogs',
  'securityEvents', 'securityLogs',
  'cells', 'internshipCells', 'tecCells',
  'departments', 'department',
  'trainings', 'training',
]);

const RESOURCE: Record<string, string> = {
  applications: 'applications',
  studentApplications: 'applications',
  internshipApplications: 'applications',
  
  advertisements: 'advertisements',
  internships: 'internships',
  postedInternships: 'internships',
  
  notifications: 'notifications',
  alerts: 'notifications',
  messages: 'notifications',
  
  emailLogs: 'emails',
  mailLogs: 'emails',
  
  students: 'students',
  studentProfiles: 'students',
  
  auditLogs: 'auditLogs',
  activityLogs: 'auditLogs',
  
  securityEvents: 'security',
  securityLogs: 'security',
  
  cells: 'cells',
  internshipCells: 'cells',
  tecCells: 'cells',
  
  departments: 'departments',
  department: 'departments',

  trainings: 'applications',
  training: 'applications',
};

let started = false;
type DbChangeStream = ReturnType<NonNullable<typeof mongoose.connection.db>['watch']>;
// Handle on the live stream so shutdown can close it deterministically.
let activeStream: DbChangeStream | null = null;
let reconnectAttempts = 0;
let streamStartedAt = 0;

/**
 * Persist the workflow projection: when the Coordinator writes trainings.status,
 * TEC (the owner of `applications`) advances applications.status. This is the
 * physical, event-synchronized status the finalized architecture requires — the
 * Coordinator never writes applications; TEC projects the training event here.
 * Only advances within the training phase; never clobbers later/terminal states.
 */
type Doc = Record<string, unknown>;

/**
 * Application statuses at or after Round 2: only these get training entries.
 * Rejected is included because an officer can reject during or after Round 2;
 * the training still happened. (A training from before an Undo rejection is
 * detached with supersededAt and skipped.)
 */
const ROUND2_OR_LATER = new Set([
  'Selected For Training', 'Training In Progress', 'Training Completed', 'Ready To Join',
  'Joined', 'Internship Completed', 'Rejected by Department', 'Terminated', 'Rejected',
]);
const str = (v: unknown) => (typeof v === 'string' && v.trim() ? v.trim() : '');

/** The Round 2 timeline entries a training stands for. */
function trainingEntries(t: Doc, app: Doc): { started: Doc; completed: Doc } {
  const dept = str(t.assignedDepartment) || str(app.assignedDepartment);
  const mentor = str(t.mentorName);
  const by = str(t.coordinatorId) || str(t.createdBy) || 'coordinator';
  const meta = { trainingId: str(t.id) || str(t.trainingId) };
  const now = new Date().toISOString();
  return {
    started: {
      id: makeId('tl'),
      at: str(t.startedAt) || str(t.createdAt) || now,
      type: 'training_in_progress',
      title: 'Round 2 — Training Started',
      description: `Training started${dept ? ` in ${dept}` : ''}${mentor ? `. Mentor: ${mentor}` : ''}.`,
      by, role: 'coordinator', remarks: '',
      previousStatus: 'Selected For Training', currentStatus: 'Training In Progress', metadata: meta,
    },
    completed: {
      id: makeId('tl'),
      at: str(t.completedAt) || str(t.updatedAt) || now,
      type: 'training_completed',
      title: 'Round 2 — Training Completed',
      description: `Training completed${dept ? ` in ${dept}` : ''}.`,
      by, role: 'coordinator', remarks: '',
      previousStatus: 'Training In Progress', currentStatus: 'Training Completed', metadata: meta,
    },
  };
}

/**
 * Bring one application in line with its training (Coordinator-owned):
 *
 *   - status: Training In Progress / Training Completed, only ever forward;
 *   - timeline: the Round 2 "started" and "completed" entries. The projector
 *     used to change only the status, so Round 2 never appeared on the
 *     officer's or the student's timeline (Dec 2026).
 *
 * Idempotent: each entry is pushed only while the timeline has no entry of
 * that type (checked in the same atomic update), so a change event and the
 * startup reconcile can both run it.
 */
async function syncTraining(t: Doc): Promise<{ status: boolean; entries: number }> {
  const db = mongoose.connection.db;
  const out = { status: false, entries: 0 };
  if (!db || t.supersededAt) return out; // detached by Undo rejection: belongs to an old cycle
  const appId = str(t.applicationId);
  if (!appId) return out;
  const tStatus = String(t.status ?? t.trainingStatus ?? '').toUpperCase();
  if (tStatus !== 'ACTIVE' && tStatus !== 'COMPLETED') return out;
  const apps = db.collection('applications');
  const byId = { $or: [{ id: appId }, { applicationId: appId }] };

  // 1. Status (forward only), as before.
  const next = tStatus === 'ACTIVE' ? 'Training In Progress' : 'Training Completed';
  const allowedFrom = next === 'Training In Progress' ? ['Selected For Training'] : ['Selected For Training', 'Training In Progress'];
  const res = await apps.updateOne(
    { ...byId, status: { $in: allowedFrom } },
    { $set: { status: next, updatedAt: new Date().toISOString() } },
  );
  out.status = res.modifiedCount > 0;

  // 2. Timeline entries.
  const app = (await apps.findOne(byId)) as Doc | null;
  if (!app || !ROUND2_OR_LATER.has(String(app.status ?? app.applicationStatus ?? ''))) return out;
  const timeline = Array.isArray(app.timeline) ? (app.timeline as Doc[]) : [];
  const has = (type: string, status: string) => timeline.some((e) => e && (e.type === type || e.currentStatus === status));
  const { started, completed } = trainingEntries(t, app);
  const add: Doc[] = [];
  if (!has('training_in_progress', 'Training In Progress')) add.push(started);
  if (tStatus === 'COMPLETED' && !has('training_completed', 'Training Completed')) add.push(completed);
  if (add.length) {
    const r = await apps.updateOne(
      { _id: app._id as never, 'timeline.type': { $nin: add.map((e) => e.type) } },
      { $push: { timeline: { $each: add } } } as never,
    );
    if (r.modifiedCount > 0) out.entries = add.length;
  }

  // TEC inbox milestone email #1 (college rule): a student finished training and
  // is back with TEC for the internship decision. Fires only on the actual
  // transition so replays and the reconcile never duplicate the mail.
  if (next === 'Training Completed' && out.status) {
    void sendTemplateEmail({
      to: await internshipCellInbox(),
      toName: 'Internship Cell',
      template: 'training_completed',
      applicationId: String(app.id ?? appId),
      data: {
        name: String(app.studentName ?? ''),
        enrollmentNumber: String(app.enrollmentNumber ?? ''),
        role: String(app.advertisementTitle ?? ''),
        department: String(app.assignedDepartment ?? app.department ?? ''),
      },
    }).catch((err) => logger.error('training_completed TEC mail failed', { err, appId }));
  }
  if (out.status || out.entries) invalidateApplications();
  return out;
}

async function projectTrainingStatus(fullDoc: unknown): Promise<void> {
  if (fullDoc && typeof fullDoc === 'object') await syncTraining(fullDoc as Doc);
}

/**
 * Catch up on trainings whose change events were missed (backend down or the
 * stream reconnecting; a new stream does not replay old events) and on
 * applications from before Round 2 entries existed. Runs whenever the stream
 * starts. Trainings are few, so a full pass is cheap.
 */
async function reconcileTrainings(): Promise<void> {
  const db = mongoose.connection.db;
  if (!db) return;
  let statuses = 0;
  let entries = 0;
  const cursor = db.collection('trainings').find({
    status: { $in: ['ACTIVE', 'COMPLETED', 'active', 'completed'] },
    supersededAt: { $exists: false },
    applicationId: { $exists: true },
  });
  for await (const t of cursor) {
    const r = await syncTraining(t as Doc);
    if (r.status) statuses += 1;
    entries += r.entries;
  }
  if (statuses || entries) logger.info('Training reconcile', { statusesProjected: statuses, timelineEntriesAdded: entries });
}

export function startChangeStream(): void {
  if (started) return;
  const db = mongoose.connection.db;
  if (!db) {
    logger.warn('startChangeStream: no DB connection yet');
    return;
  }
  started = true;
  streamStartedAt = Date.now();

  const stream = db.watch([], { fullDocument: 'updateLookup' });
  activeStream = stream;

  stream.on('change', (change: unknown) => {
    const c = change as {
      operationType?: string;
      ns?: { coll?: string };
      documentKey?: { _id?: unknown };
      fullDocument?: { id?: string; applicationId?: string };
    };
    const coll = c.ns?.coll;
    if (!coll || !WATCHED.has(coll)) return;

    // Before telling the browsers, so their refetch does not read the old copy.
    if (APPLICATION_SOURCES.has(coll)) invalidateApplications();

    emitChange({
      resource: RESOURCE[coll] ?? coll,
      action: c.operationType ?? 'update',
      id: c.fullDocument?.id ?? (c.documentKey?._id ? String(c.documentKey._id) : undefined),
    });
    
    // Any application/advertisement/training change also affects the dashboard metrics.
    if (coll === 'applications' || coll === 'advertisements' || coll === 'trainings' || coll === 'training') {
      emitChange({ resource: 'dashboard', action: c.operationType ?? 'update' });
      
      // If a training record is updated, also emit change event for its parent application!
      if (coll === 'trainings' || coll === 'training') {
        const fullDoc = c.fullDocument as any;
        const appId = fullDoc?.applicationId || fullDoc?.id || '';
        if (appId) {
          emitChange({ resource: 'applications', action: 'update', id: appId });
        }
        // Persist the workflow projection onto applications.status (owned here).
        void projectTrainingStatus(c.fullDocument).catch((err) =>
          logger.error('training status projection failed', { err }),
        );
      }
    }
  });

  stream.on('error', (err: unknown) => {
    logger.error('change stream error', { err });
    started = false;
    // If the stream had been healthy for a while, treat this as a fresh failure
    // so a long-lived stream doesn't inherit a huge backoff from old blips.
    if (Date.now() - streamStartedAt > 60_000) reconnectAttempts = 0;
    reconnectAttempts += 1;
    // Exponential backoff + jitter — avoids a reconnect storm hammering Atlas
    // (all portals retrying at a fixed 3s amplifies M0 TLS handshake failures).
    const delay = Math.min(3000 * 2 ** (reconnectAttempts - 1), 60_000) + Math.floor(Math.random() * 1000);
    logger.warn(`change stream reconnect in ${delay}ms (attempt ${reconnectAttempts})`);
    setTimeout(() => startChangeStream(), delay);
  });

  logger.info('MongoDB change stream started (real-time sync active)');
  void reconcileTrainings().catch((err) => logger.error('training reconcile failed', { err }));
}

/**
 * Close the change stream during shutdown. Without this the stream's error
 * handler fires while the process is tearing down and schedules a reconnect
 * timer on a dying process.
 */
export function stopChangeStream(): void {
  started = false;
  const stream = activeStream;
  activeStream = null;
  if (!stream) return;
  stream.removeAllListeners();
  void stream.close().catch(() => {});
}
