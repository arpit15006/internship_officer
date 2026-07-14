import type { AuditLog } from '@icmp/shared';
import type { AuditLogRepository } from '../types';
import { AuditLogModel } from '../../db/models';
import { cleanMany } from './helpers';
import { aggregateCollection } from '../../utils/compatibility';

export const mongoAuditRepo: AuditLogRepository = {
  async append(entry) {
    await AuditLogModel.create(entry);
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
