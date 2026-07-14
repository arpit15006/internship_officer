import type { AuditLog } from '@icmp/shared';
import type { AuditLogRepository } from '../types';
import { mutateCollection, readCollection } from '../jsonStore';

const COLLECTION = 'auditLogs';

export const jsonAuditRepo: AuditLogRepository = {
  // Append-only — entries are NEVER updated or removed.
  async append(entry) {
    await mutateCollection<AuditLog, void>(COLLECTION, (items) => {
      items.push(entry);
      return { data: items, result: undefined };
    });
  },

  async listByEntity(entity, entityId) {
    const all = await readCollection<AuditLog>(COLLECTION);
    return all
      .filter((a) => a.entity === entity && a.entityId === entityId)
      .sort((a, b) => (a.timestamp < b.timestamp ? 1 : -1));
  },

  async all() {
    return readCollection<AuditLog>(COLLECTION);
  },
};
