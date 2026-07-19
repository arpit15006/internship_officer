import type { AuditLog } from '@icmp/shared';
import type { AuditLogRepository } from '../types';
import { AuditLogModel } from '../../db/models';
import { cleanMany } from './helpers';
import { aggregateCollection } from '../../utils/compatibility';

// Keep only the newest MAX_AUDIT records in the shared auditLogs collection.
// After each write, evict the oldest entries beyond the cap (rolling window).
const MAX_AUDIT = 500;
async function enforceAuditCap(): Promise<void> {
  try {
    const total = await AuditLogModel.countDocuments();
    if (total <= MAX_AUDIT) return;
    const oldest = await AuditLogModel.find({}, { _id: 1 })
      .sort({ timestamp: 1 })
      .limit(total - MAX_AUDIT)
      .lean();
    if (oldest.length) {
      await AuditLogModel.deleteMany({ _id: { $in: oldest.map((o) => o._id) } });
    }
  } catch {
    /* best-effort — never break the primary action */
  }
}

export const mongoAuditRepo: AuditLogRepository = {
  async append(entry) {
    await AuditLogModel.create(entry);
    await enforceAuditCap();
  },

  async listByEntity(entity, entityId) {
    const list = await aggregateCollection('auditLogs');
    const items = list.filter((a) => a.entity === entity && a.entityId === entityId);
    items.sort((a, b) => new Date(b.timestamp).getTime() - new Date(a.timestamp).getTime());
    return cleanMany<AuditLog>(items);
  },

  async all() {
    const items = await aggregateCollection('auditLogs');
    return cleanMany<AuditLog>(items);
  },
};
