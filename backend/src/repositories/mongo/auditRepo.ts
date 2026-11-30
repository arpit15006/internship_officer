import type { AuditLog } from '@icmp/shared';
import type { AuditLogRepository } from '../types';
import { AuditLogModel } from '../../db/models';
import { cleanMany } from './helpers';
import { aggregateCollection } from '../../utils/compatibility';

// Retention is a TIME policy, never a per-write side effect.
//
// The auditLogs collection is SHARED with the Student and Coordinator portals,
// whose PUBLIC endpoints write audit rows (a failed login needs no account). A
// write-triggered cap therefore let an unauthenticated actor evict this
// portal's records simply by generating traffic. Rows carry an `expireAt` Date
// and the server expires them on its own schedule (see db/models.ts) —
// `timestamp` is an ISO string, which a TTL index cannot act on.
const AUDIT_RETENTION_DAYS = parseInt(process.env.AUDIT_RETENTION_DAYS ?? '730', 10);

/** Absolute expiry stamp for a new audit row; the TTL monitor reads this. */
function auditExpiry(): Date {
  return new Date(Date.now() + AUDIT_RETENTION_DAYS * 24 * 60 * 60 * 1000);
}

export const mongoAuditRepo: AuditLogRepository = {
  async append(entry) {
    await AuditLogModel.create({ ...entry, expireAt: auditExpiry() });
  },

  async listByEntity(entity, entityId) {
    // Filtered in the database: this runs on every application page, and used
    // to read the whole audit log (kept for two years) to find a few rows.
    const list = await aggregateCollection('auditLogs', { entity, entityId });
    const items = list.filter((a) => a.entity === entity && a.entityId === entityId);
    items.sort((a, b) => new Date(b.timestamp).getTime() - new Date(a.timestamp).getTime());
    return cleanMany<AuditLog>(items);
  },

  async all() {
    const items = await aggregateCollection('auditLogs');
    return cleanMany<AuditLog>(items);
  },
};
