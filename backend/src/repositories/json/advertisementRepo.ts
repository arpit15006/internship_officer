import type { Advertisement, AdvertisementQuery, Paginated } from '@icmp/shared';
import type { AdvertisementRepository } from '../types';
import { mutateCollection, readCollection } from '../jsonStore';
import { nowIso } from '../../utils/ids';
import { paginate } from '../../utils/http';

const COLLECTION = 'advertisements';

function applyFilters(items: Advertisement[], q: AdvertisementQuery): Advertisement[] {
  let out = items;
  if (!q.includeDeleted) out = out.filter((a) => !a.isDeleted);
  if (q.status) out = out.filter((a) => a.status === q.status);
  if (q.department) out = out.filter((a) => a.department === q.department);
  if (q.search) {
    const s = q.search.toLowerCase();
    out = out.filter(
      (a) =>
        a.title.toLowerCase().includes(s) ||
        a.department.toLowerCase().includes(s),
    );
  }
  return out;
}

function sortItems(items: Advertisement[], sortBy?: string, dir: 'asc' | 'desc' = 'desc') {
  const key = (sortBy ?? 'createdAt') as keyof Advertisement;
  const mul = dir === 'asc' ? 1 : -1;
  return [...items].sort((a, b) => {
    const av = a[key];
    const bv = b[key];
    if (av == null) return 1;
    if (bv == null) return -1;
    if (av < bv) return -1 * mul;
    if (av > bv) return 1 * mul;
    return 0;
  });
}

export const jsonAdvertisementRepo: AdvertisementRepository = {
  async list(query) {
    const all = await readCollection<Advertisement>(COLLECTION);
    const filtered = sortItems(applyFilters(all, query), query.sortBy, query.sortDir);
    const start = (query.page - 1) * query.limit;
    const page = filtered.slice(start, start + query.limit);
    return paginate(page, filtered.length, query.page, query.limit);
  },

  async findById(id) {
    const all = await readCollection<Advertisement>(COLLECTION);
    return all.find((a) => a.id === id) ?? null;
  },

  async create(doc) {
    return mutateCollection<Advertisement, Advertisement>(COLLECTION, (items) => {
      items.push(doc);
      return { data: items, result: doc };
    });
  },

  async update(id, patch) {
    return mutateCollection<Advertisement, Advertisement | null>(COLLECTION, (items) => {
      const idx = items.findIndex((a) => a.id === id);
      if (idx === -1) return { data: items, result: null };
      items[idx] = { ...items[idx], ...patch, updatedAt: nowIso() };
      return { data: items, result: items[idx] };
    });
  },

  async incrementApplications(id, delta) {
    await mutateCollection<Advertisement, void>(COLLECTION, (items) => {
      const idx = items.findIndex((a) => a.id === id);
      if (idx !== -1) {
        items[idx] = {
          ...items[idx],
          applicationsCount: Math.max(0, (items[idx].applicationsCount ?? 0) + delta),
        };
      }
      return { data: items, result: undefined };
    });
  },

  async all() {
    const items = await readCollection<Advertisement>(COLLECTION);
    return items.filter((a) => !a.isDeleted);
  },
};
