import type { AuditAction, AuditLog } from '@icmp/shared';
import { repos } from '../repositories';
import { auditLogger } from '../config/logger';
import { makeId, nowIso } from '../utils/ids';
import type { ActorContext } from './context';

interface RecordParams {
  actor: ActorContext;
  action: AuditAction;
  entity: string;
  entityId: string;
  previousValue?: unknown;
  newValue?: unknown;
}

/**
 * Append an immutable audit entry. Writes to BOTH the audit.log file (Winston)
 * and the auditLogs.json collection so the data is queryable in-app and durable
 * on disk. Audit entries are never updated or deleted.
 */
export async function recordAudit(params: RecordParams): Promise<void> {
  const entry: AuditLog = {
    id: makeId('aud'),
    action: params.action,
    userId: params.actor.userId,
    userName: params.actor.userName,
    // Recorded so the shared audit log can show who acted, not just their name.
    role: params.actor.role ?? 'internship_cell',
    entity: params.entity,
    entityId: params.entityId,
    previousValue: params.previousValue ?? null,
    newValue: params.newValue ?? null,
    ip: params.actor.ip,
    timestamp: nowIso(),
  };

  await repos.audit.append(entry);
  auditLogger.info('audit', entry);
}
