import type { Advertisement, AdvertisementQuery } from '@icmp/shared';
import type { AdvertisementRepository } from '../types';
import mongoose from 'mongoose';
import { AdvertisementModel } from '../../db/models';
import { nowIso } from '../../utils/ids';
import { paginate } from '../../utils/http';
import { clean } from './helpers';
import { aggregateCollection } from '../../utils/compatibility';

/** Generic helper to sort, search, and paginate the merged dataset */
function queryMergedDataset(items: any[], query: any, searchFields: string[], defaultSortField = 'createdAt'): any {
  let out = [...items];
  
  // 1. Search
  if (query.search) {
    const s = query.search.toLowerCase();
    out = out.filter(item => 
      searchFields.some(field => {
        const val = item[field];
        return val && String(val).toLowerCase().includes(s);
      })
    );
  }

  // 2. Sort
  const sortKey = query.sortBy ?? defaultSortField;
  const dir = query.sortDir === 'asc' ? 1 : -1;
  out.sort((a, b) => {
    const valA = a[sortKey];
    const valB = b[sortKey];
    if (valA == null && valB != null) return 1;
    if (valA != null && valB == null) return -1;
    if (valA < valB) return -1 * dir;
    if (valA > valB) return 1 * dir;
    return 0;
  });

  // 3. Paginate
  const total = out.length;
  const skip = (query.page - 1) * query.limit;
  const pageItems = out.slice(skip, skip + query.limit);

  return { items: pageItems, total };
}

export const mongoAdvertisementRepo: AdvertisementRepository = {
  async list(query: AdvertisementQuery) {
    const all = await aggregateCollection('internships');
    let filtered = all;
    if (!query.includeDeleted) filtered = filtered.filter(x => !x.isDeleted);
    if (query.status) filtered = filtered.filter(x => x.status === query.status);
    if (query.department) filtered = filtered.filter(x => x.department === query.department);

    const { items, total } = queryMergedDataset(filtered, query, ['title', 'department'], 'createdAt');
    return paginate(items, total, query.page, query.limit);
  },

  async findById(id) {
    return (await aggregateCollection('internships')).find(x => x.id === id || String(x._id) === id) || null;
  },

  async create(doc) {
    await AdvertisementModel.create(doc);
    return doc;
  },

  async update(id, patch) {
    const queryConds: any[] = [{ id }];
    if (mongoose.Types.ObjectId.isValid(id)) {
      queryConds.push({ _id: id });
    }
    const doc = await AdvertisementModel.findOneAndUpdate(
      { $or: queryConds },
      { $set: { ...patch, updatedAt: nowIso() } },
      { new: true },
    ).lean();
    return doc ? clean<Advertisement>(doc) : null;
  },

  async incrementApplications(id, delta) {
    const queryConds: any[] = [{ id }];
    if (mongoose.Types.ObjectId.isValid(id)) {
      queryConds.push({ _id: id });
    }
    const doc = await AdvertisementModel.findOne({ $or: queryConds }).lean();
    if (!doc) return;
    const next = Math.max(0, (doc.applicationsCount ?? 0) + delta);
    await AdvertisementModel.updateOne({ $or: queryConds }, { $set: { applicationsCount: next } });
  },

  async all() {
    return (await aggregateCollection('internships')).filter(x => !x.isDeleted);
  },
};
