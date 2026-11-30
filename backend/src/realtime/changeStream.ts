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
import { env } from '../config/env';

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
async function projectTrainingStatus(fullDoc: unknown): Promise<void> {
  const db = mongoose.connection.db;
  const doc = fullDoc as { id?: string; applicationId?: string; status?: string; trainingStatus?: string } | undefined;
  if (!db || !doc) return;
  const appId = doc.applicationId || doc.id;
  if (!appId) return;
  const tStatus = String(doc.status ?? doc.trainingStatus ?? '').toUpperCase();
  let next: string | null = null;
  if (tStatus === 'ACTIVE') next = 'Training In Progress';
  else if (tStatus === 'COMPLETED') next = 'Training Completed';
  if (!next) return;
  const allowedFrom =
    next === 'Training In Progress'
      ? ['Selected For Training']
      : ['Selected For Training', 'Training In Progress'];
  const res = await db.collection('applications').updateOne(
    { $or: [{ id: appId }, { applicationId: appId }], status: { $in: allowedFrom } },
    { $set: { status: next, updatedAt: new Date().toISOString() } },
  );
  // TEC inbox milestone email #1 (college rule): a student finished training and
  // is back with TEC for the internship decision. Fires only on the actual
  // transition (modifiedCount) so replays/re-saves never duplicate the mail.
  if (next === 'Training Completed' && res.modifiedCount > 0) {
    const app = (await db
      .collection('applications')
      .findOne({ $or: [{ id: appId }, { applicationId: appId }] })) as Record<string, unknown> | null;
    if (app) {
      void sendTemplateEmail({
        to: env.email.coordinator,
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
  }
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
