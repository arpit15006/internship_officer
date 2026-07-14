import type { Application, ApplicationQuery } from '@icmp/shared';
import type { ApplicationRepository } from '../types';
import { mutateCollection, readCollection } from '../jsonStore';
import { nowIso } from '../../utils/ids';
import { paginate } from '../../utils/http';

const COLLECTION = 'applications';

function applyFilters(items: Application[], q: ApplicationQuery): Application[] {
  let out = items;
  if (q.status) out = out.filter((a) => a.status === q.status);
  if (q.department) out = out.filter((a) => a.department === q.department);
  if (q.advertisementId) out = out.filter((a) => a.advertisementId === q.advertisementId);
  if (q.cgpaMin != null) out = out.filter((a) => a.cgpa >= q.cgpaMin!);
  if (q.cgpaMax != null) out = out.filter((a) => a.cgpa <= q.cgpaMax!);
  if (q.dateFrom) {
    const from = new Date(q.dateFrom).getTime();
    out = out.filter((a) => new Date(a.appliedDate).getTime() >= from);
  }
  if (q.dateTo) {
    const to = new Date(q.dateTo).getTime();
    out = out.filter((a) => new Date(a.appliedDate).getTime() <= to);
  }
  if (q.search) {
    const s = q.search.toLowerCase();
    out = out.filter(
      (a) =>
        a.studentName.toLowerCase().includes(s) ||
        a.enrollmentNumber.toLowerCase().includes(s) ||
        a.email.toLowerCase().includes(s),
    );
  }
  return out;
}

function sortItems(items: Application[], sortBy?: string, dir: 'asc' | 'desc' = 'desc') {
  const key = (sortBy ?? 'appliedDate') as keyof Application;
  const mul = dir === 'asc' ? 1 : -1;
  return [...items].sort((a, b) => {
    const av = a[key] as unknown as string | number;
    const bv = b[key] as unknown as string | number;
    if (av == null) return 1;
    if (bv == null) return -1;
    if (av < bv) return -1 * mul;
    if (av > bv) return 1 * mul;
    return 0;
  });
}

export const jsonApplicationRepo: ApplicationRepository = {
  async list(query) {
    const all = await readCollection<Application>(COLLECTION);
    const filtered = sortItems(applyFilters(all, query), query.sortBy, query.sortDir);
    const start = (query.page - 1) * query.limit;
    const page = filtered.slice(start, start + query.limit);
    return paginate(page, filtered.length, query.page, query.limit);
  },

  async findById(id) {
    const all = await readCollection<Application>(COLLECTION);
    return all.find((a) => a.id === id) ?? null;
  },

  async findManyByIds(ids) {
    const set = new Set(ids);
    const all = await readCollection<Application>(COLLECTION);
    return all.filter((a) => set.has(a.id));
  },

  async update(id, patch) {
    return mutateCollection<Application, Application | null>(COLLECTION, (items) => {
      const idx = items.findIndex((a) => a.id === id);
      if (idx === -1) return { data: items, result: null };
      items[idx] = { ...items[idx], ...patch, updatedAt: nowIso() };
      return { data: items, result: items[idx] };
    });
  },

  async all() {
    return readCollection<Application>(COLLECTION);
  },
};
