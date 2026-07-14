import type { EmailLog, EmailLogQuery } from '@icmp/shared';
import type { EmailLogRepository } from '../types';
import { EmailLogModel } from '../../db/models';
import { paginate } from '../../utils/http';
import { cleanMany, searchRegex } from './helpers';
import { aggregateCollection } from '../../utils/compatibility';

export const mongoEmailRepo: EmailLogRepository = {
  async append(entry) {
    await EmailLogModel.create(entry);
  },

  async list(query: EmailLogQuery) {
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
