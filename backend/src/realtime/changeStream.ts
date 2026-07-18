import mongoose from 'mongoose';
import { logger } from '../config/logger';
import { emitChange } from './io';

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

export function startChangeStream(): void {
  if (started) return;
  const db = mongoose.connection.db;
  if (!db) {
    logger.warn('startChangeStream: no DB connection yet');
    return;
  }
  started = true;

  const stream = db.watch([], { fullDocument: 'updateLookup' });

  stream.on('change', (change: unknown) => {
    const c = change as {
      operationType?: string;
      ns?: { coll?: string };
      documentKey?: { _id?: unknown };
      fullDocument?: { id?: string; applicationId?: string };
    };
    const coll = c.ns?.coll;
    if (!coll || !WATCHED.has(coll)) return;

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
      }
    }
  });

  stream.on('error', (err: unknown) => {
    logger.error('change stream error', { err });
    started = false;
    // Attempt to resume after a short delay.
    setTimeout(() => startChangeStream(), 3000);
  });

  logger.info('MongoDB change stream started (real-time sync active)');
}
