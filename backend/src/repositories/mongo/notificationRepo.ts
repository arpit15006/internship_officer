import type { Notification, NotificationQuery } from '@icmp/shared';
import type { NotificationRepository } from '../types';
import { NotificationModel } from '../../db/models';
import { paginate } from '../../utils/http';
import { clean, cleanMany } from './helpers';
import { aggregateCollection } from '../../utils/compatibility';

export const mongoNotificationRepo: NotificationRepository = {
  async add(entry) {
    await NotificationModel.create(entry);
  },

  async list(query: NotificationQuery) {
    let items = (await aggregateCollection('notifications')) as Notification[];

    if (query.unreadOnly) {
      items = items.filter((n) => n.read === false);
    }

    // Sort by createdAt desc
    items.sort((a, b) => new Date(b.createdAt).getTime() - new Date(a.createdAt).getTime());

    const skip = (query.page - 1) * query.limit;
    const paginated = items.slice(skip, skip + query.limit);
    return paginate(cleanMany<Notification>(paginated), items.length, query.page, query.limit);
  },

  async unreadCount() {
    const list = await aggregateCollection('notifications');
    const unread = list.filter((n) => n.read === false);
    return unread.length;
  },

  async markRead(id) {
    const doc = await NotificationModel.findOneAndUpdate(
      { id },
      { $set: { read: true } },
      { new: true },
    ).lean();
    return doc ? clean<Notification>(doc) : null;
  },

  async markAllRead() {
    const res = await NotificationModel.updateMany({ read: false }, { $set: { read: true } });
    return res.modifiedCount ?? 0;
  },
};
