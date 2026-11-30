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

/**
 * The same rule as `isForOfficer`, expressed as a Mongo filter so writes can be
 * scoped exactly the way the reads are.
 */
const OFFICER_SCOPE = {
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
};

/**
 * Database-side pre-filter for reads: every row `isForOfficer` accepts, and
 * none of the students' or coordinators' rows. It is deliberately a little
 * wider than the rule (a blank or null audience falls through to the shape
 * check), and `isForOfficer` still runs on what comes back, so the result is
 * exactly what the full read produced. Without it every bell refresh read the
 * whole shared collection, which grows with every student.
 */
const READ_SCOPE = {
  $or: [
    { audience: 'internship_cell' },
    {
      audience: { $in: [null, ''] },
      recipientId: { $in: [null, ''] },
      userId: { $in: [null, ''] },
      studentId: { $in: [null, ''] },
      enrollmentNumber: { $in: [null, ''] },
      assignedDepartment: { $in: [null, ''] },
    },
  ],
};

export const mongoNotificationRepo: NotificationRepository = {
  async add(entry) {
    await NotificationModel.create(entry);
  },

  async list(query: NotificationQuery) {
    let items = ((await aggregateCollection('notifications', READ_SCOPE)) as Notification[]).filter((n) =>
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
    const list = await aggregateCollection('notifications', { $and: [READ_SCOPE, { read: false }] });
    const unread = list.filter(
      (n) => n.read === false && isForOfficer(n as unknown as Record<string, unknown>),
    );
    return unread.length;
  },

  async markRead(id) {
    // Scoped like the list and like markAllRead: marking one by id must not
    // reach a student's or a coordinator's notification in the shared
    // collection, whatever id a request carries.
    const doc = await NotificationModel.findOneAndUpdate(
      { id, ...OFFICER_SCOPE },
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
      { read: false, ...OFFICER_SCOPE },
      { $set: { read: true } },
    );
    return res.modifiedCount ?? 0;
  },
};
