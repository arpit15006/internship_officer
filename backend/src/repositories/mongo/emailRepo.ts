import type { EmailLog, EmailLogQuery } from '@icmp/shared';
import type { EmailLogRepository } from '../types';
import { EmailLogModel } from '../../db/models';
import { paginate } from '../../utils/http';
import { cleanMany, searchRegex } from './helpers';
import mongoose from 'mongoose';
import { aggregateCollection, normalizeDoc, singleCollectionFor } from '../../utils/compatibility';


/** When a new email log row expires (EMAIL_LOG_RETENTION_DAYS, default 730). */
function emailLogExpiry(): Date {
  const days = parseInt(process.env.EMAIL_LOG_RETENTION_DAYS ?? '730', 10) || 730;
  return new Date(Date.now() + days * 24 * 60 * 60 * 1000);
}

export const mongoEmailRepo: EmailLogRepository = {
  async append(entry) {
    await EmailLogModel.create({ ...entry, expireAt: emailLogExpiry() });
  },

  async list(query: EmailLogQuery) {
    // Page in the database when there is a single emailLogs collection (the
    // normal case). Email logs are never deleted, so reading them all for each
    // page grew without limit. The order and filters are the same as below.
    const coll = await singleCollectionFor('emailLogs');
    const db = mongoose.connection.db;
    if (coll && db) {
      const filter: Record<string, unknown> = {};
      if (query.template) filter.template = query.template;
      if (query.search) {
        const rx = searchRegex(query.search);
        filter.$or = [{ recipient: rx }, { recipientName: rx }, { subject: rx }];
      }
      const skip = (query.page - 1) * query.limit;
      const [total, docs] = await Promise.all([
        db.collection(coll).countDocuments(filter),
        db.collection(coll).find(filter).sort({ sentAt: -1, _id: 1 }).skip(skip).limit(query.limit).toArray(),
      ]);
      const page = docs.map((d) => normalizeDoc('emailLogs', d)) as EmailLog[];
      return paginate(cleanMany<EmailLog>(page), total, query.page, query.limit);
    }

    let items = (await aggregateCollection('emailLogs')) as EmailLog[];

    if (query.template) {
      items = items.filter((e) => e.template === query.template);
    }
    if (query.search) {
      const rx = searchRegex(query.search);
      items = items.filter(
        (e) => rx.test(e.recipient) || rx.test(e.recipientName) || rx.test(e.subject)
      );
    }

    // Sort by sentAt desc
    items.sort((a, b) => new Date(b.sentAt).getTime() - new Date(a.sentAt).getTime());

    const skip = (query.page - 1) * query.limit;
    const paginated = items.slice(skip, skip + query.limit);
    return paginate(cleanMany<EmailLog>(paginated), items.length, query.page, query.limit);
  },

  async all() {
    const items = await aggregateCollection('emailLogs');
    return cleanMany<EmailLog>(items);
  },
};
