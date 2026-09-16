import type { Notification, NotificationQuery } from '@icmp/shared';
import type { NotificationRepository } from '../types';
import { NotificationModel } from '../../db/models';
import { paginate } from '../../utils/http';
import { clean, cleanMany } from './helpers';
import { aggregateCollection } from '../../utils/compatibility';


/**
 * Is this shared-collection row addressed to the Internship Cell?
 *
 * The notifications collection is written by all four portals. Rows meant for a
 * student carry a recipient id, and rows meant for a coordinator carry an
 * assigned department — reading the collection unfiltered surfaced every
 * student's and coordinator's notifications in the officer feed.
 *
 * Rows created by this portal are tagged `audience: 'internship_cell'`. Rows
 * written before that tag existed are matched by shape instead: no recipient
 * and no department means it was ours.
 */
function isForOfficer(n: Record<string, unknown>): boolean {
  if (n.audience) return n.audience === 'internship_cell';
  const addressedToStudent = Boolean(n.recipientId || n.userId || n.studentId || n.enrollmentNumber);
  const addressedToDepartment = Boolean(n.assignedDepartment);
  return !addressedToStudent && !addressedToDepartment;
}

export const mongoNotificationRepo: NotificationRepository = {
  async add(entry) {
    await NotificationModel.create(entry);
  },

  async list(query: NotificationQuery) {
    let items = ((await aggregateCollection('notifications')) as Notification[]).filter((n) =>
      isForOfficer(n as unknown as Record<string, unknown>),
    );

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
    const unread = list.filter(
      (n) => n.read === false && isForOfficer(n as unknown as Record<string, unknown>),
    );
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
    // Scope the write the same way the reads are scoped. This used to be an
    // unfiltered updateMany over the SHARED collection, so one officer clicking
    // "mark all read" cleared the unread state of every student and every
    // coordinator in the system — permanently, because the student portal's
    // reconciliation only checks whether a notification exists, not whether it
    // was read.
    const res = await NotificationModel.updateMany(
      {
        read: false,
        $or: [
          { audience: 'internship_cell' },
          {
            audience: { $exists: false },
            recipientId: { $in: [null, ''] },
            userId: { $in: [null, ''] },
            studentId: { $in: [null, ''] },
            assignedDepartment: { $in: [null, ''] },
          },
        ],
      },
      { $set: { read: true } },
    );
    return res.modifiedCount ?? 0;
  },
};
