import type { Request, Response } from 'express';
import type { NotificationQuery } from '@icmp/shared';
import { repos } from '../repositories';
import { validatedQuery } from '../middleware/validate';
import { ok } from '../utils/http';

export async function list(req: Request, res: Response) {
  const query = validatedQuery<NotificationQuery>(req);
  const [page, unreadCount] = await Promise.all([
    repos.notifications.list(query),
    repos.notifications.unreadCount(),
  ]);
  return ok(res, { ...page, unreadCount });
}

export async function markRead(req: Request, res: Response) {
  const n = await repos.notifications.markRead(req.params.id);
  return ok(res, n);
}

export async function markAllRead(_req: Request, res: Response) {
  const count = await repos.notifications.markAllRead();
  return ok(res, { count }, 'All notifications marked as read');
}
