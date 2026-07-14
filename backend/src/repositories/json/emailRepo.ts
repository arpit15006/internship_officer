import type { EmailLog, EmailLogQuery } from '@icmp/shared';
import type { EmailLogRepository } from '../types';
import { mutateCollection, readCollection } from '../jsonStore';
import { paginate } from '../../utils/http';

const COLLECTION = 'emailLogs';

export const jsonEmailRepo: EmailLogRepository = {
  // Append-only — email logs are NEVER deleted.
  async append(entry) {
    await mutateCollection<EmailLog, void>(COLLECTION, (items) => {
      items.push(entry);
      return { data: items, result: undefined };
    });
  },

  async list(query) {
    let all = await readCollection<EmailLog>(COLLECTION);
    if (query.template) all = all.filter((e) => e.template === query.template);
    if (query.search) {
      const s = query.search.toLowerCase();
      all = all.filter(
        (e) =>
          e.recipient.toLowerCase().includes(s) ||
          e.recipientName.toLowerCase().includes(s) ||
          e.subject.toLowerCase().includes(s),
      );
    }
    all.sort((a, b) => (a.sentAt < b.sentAt ? 1 : -1));
    const start = (query.page - 1) * query.limit;
    const page = all.slice(start, start + query.limit);
    return paginate(page, all.length, query.page, query.limit);
  },

  async all() {
    return readCollection<EmailLog>(COLLECTION);
  },
};
