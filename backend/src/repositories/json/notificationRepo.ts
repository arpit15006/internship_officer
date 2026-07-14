import type { Notification, NotificationQuery } from '@icmp/shared';
import type { NotificationRepository } from '../types';
import { mutateCollection, readCollection } from '../jsonStore';
import { paginate } from '../../utils/http';

const COLLECTION = 'notifications';

export const jsonNotificationRepo: NotificationRepository = {
  async add(entry) {
    await mutateCollection<Notification, void>(COLLECTION, (items) => {
      items.unshift(entry); // newest first
      return { data: items, result: undefined };
    });
  },

  async list(query) {
    let all = await readCollection<Notification>(COLLECTION);
    all.sort((a, b) => (a.createdAt < b.createdAt ? 1 : -1));
    if (query.unreadOnly) all = all.filter((n) => !n.read);
    const start = (query.page - 1) * query.limit;
    const page = all.slice(start, start + query.limit);
    return paginate(page, all.length, query.page, query.limit);
  },

  async unreadCount() {
    const all = await readCollection<Notification>(COLLECTION);
    return all.filter((n) => !n.read).length;
  },

  async markRead(id) {
    return mutateCollection<Notification, Notification | null>(COLLECTION, (items) => {
      const idx = items.findIndex((n) => n.id === id);
      if (idx === -1) return { data: items, result: null };
      items[idx] = { ...items[idx], read: true };
      return { data: items, result: items[idx] };
    });
  },

  async markAllRead() {
    return mutateCollection<Notification, number>(COLLECTION, (items) => {
      let count = 0;
      const data = items.map((n) => {
        if (!n.read) {
          count += 1;
          return { ...n, read: true };
        }
        return n;
      });
      return { data, result: count };
    });
  },
};
