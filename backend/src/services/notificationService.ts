import type { Notification, NotificationType } from '@icmp/shared';
import { repos } from '../repositories';
import { makeId, nowIso } from '../utils/ids';
import { logger } from '../config/logger';

interface NotifyParams {
  title: string;
  message: string;
  type: NotificationType;
  entityId?: string | null;
  link?: string | null;
}

/**
 * Create a notification (best-effort — a failure here must never break the
 * primary action, so callers don't await-throw on it).
 */
export async function notify(params: NotifyParams): Promise<void> {
  try {
    const entry: Notification = {
      id: makeId('notif'),
      title: params.title,
      message: params.message,
      type: params.type,
      entityId: params.entityId ?? null,
      link: params.link ?? null,
      read: false,
      createdAt: nowIso(),
      // Marks this row as addressed to the Internship Cell. The notifications
      // collection is SHARED with three other portals, so a row needs to say
      // who it is for — see repositories/mongo/notificationRepo.ts.
      audience: 'internship_cell',
    } as Notification;
    await repos.notifications.add(entry);
  } catch (err) {
    logger.error('notify failed', { err });
  }
}
