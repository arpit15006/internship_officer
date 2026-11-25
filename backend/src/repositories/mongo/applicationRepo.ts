import type { Application, ApplicationQuery } from '@icmp/shared';
import type { ApplicationRepository } from '../types';
import mongoose from 'mongoose';
import { ApplicationModel, StudentModel } from '../../db/models';
import { nowIso } from '../../utils/ids';
import { paginate } from '../../utils/http';
import { searchRegex } from './helpers';
import { patchToShared, toApplication, type SharedStudent } from './mappers';
import { aggregateCollection } from '../../utils/compatibility';
import { canonicalDept } from '../../db/departmentAliases';

/**
 * Load the students referenced by a set of application docs and index them by
 * studentId AND enrollmentNumber, so we can enrich records that reference a
 * student either way.
 */
async function loadStudents(
  apps: Record<string, unknown>[],
): Promise<Map<string, SharedStudent>> {
  const ids = new Set<string>();
  for (const a of apps) {
    if (a.studentId) ids.add(String(a.studentId));
    if (a.userId) ids.add(String(a.userId));
    if (a.enrollmentNumber) ids.add(String(a.enrollmentNumber));
  }
  if (ids.size === 0) return new Map();
  const list = [...ids];
  const students = await StudentModel.find({
    $or: [
      { studentId: { $in: list } },
      { id: { $in: list } },
      { enrollmentNumber: { $in: list } },
    ],
  }).lean();
  const map = new Map<string, SharedStudent>();
  for (const s of students as unknown as SharedStudent[]) {
    if (s.studentId) map.set(String(s.studentId), s);
    if (s.id) map.set(String(s.id), s);
    if (s.enrollmentNumber) map.set(String(s.enrollmentNumber), s);
  }
  return map;
}

function studentFor(
  a: Record<string, unknown>,
  map: Map<string, SharedStudent>,
): SharedStudent | null {
  return (
    (a.studentId && map.get(String(a.studentId))) ||
    (a.userId && map.get(String(a.userId))) ||
    (a.enrollmentNumber && map.get(String(a.enrollmentNumber))) ||
    null
  );
}

async function enrich(apps: Record<string, unknown>[]): Promise<Application[]> {
  const students = await loadStudents(apps);
  
  const appIds = apps.map((a) => String(a.id || a.applicationId || '')).filter(Boolean);
  const studentIds = apps.map((a) => String(a.enrollmentNumber || a.studentId || a.userId || '')).filter(Boolean);
  
  const db = mongoose.connection.db;
  const trainings = db && (appIds.length > 0 || studentIds.length > 0)
    ? await db.collection('trainings').find({
        $or: [
          { applicationId: { $in: appIds } },
          { studentId: { $in: studentIds } },
        ]
      }).toArray()
    : [];
    
  const trainingMap = new Map<string, any>();
  for (const t of trainings) {
    if (t.applicationId) trainingMap.set(String(t.applicationId), t);
    if (t.studentId) trainingMap.set(String(t.studentId), t);
  }

  // Load the advertisements these applications were submitted against, so we
  // can surface the department the post is published under (the "department in
  // which the student applied") and a reliable post title.
  const adIds = apps
    .map((a) => String(a.advertisementId || a.internshipId || ''))
    .filter(Boolean);
  const ads = db && adIds.length > 0
    ? await db.collection('advertisements').find({
        $or: [{ id: { $in: adIds } }, { advertisementId: { $in: adIds } }],
      }).toArray()
    : [];
  const adMap = new Map<string, any>();
  for (const ad of ads) {
    if (ad.id) adMap.set(String(ad.id), ad);
    if (ad.advertisementId) adMap.set(String(ad.advertisementId), ad);
  }

  return apps.map((a) => {
    const ad = adMap.get(String(a.advertisementId || a.internshipId || ''));
    if (ad) {
      // Seed the raw doc so the mapper picks these up.
      // The post department is the one chosen at Round 1; until then there is none.
      // (Ads no longer carry a department, so the ad is not a source for it.)
      if (!a.advertisementTitle && (ad.title || ad.position))
        (a as Record<string, unknown>).advertisementTitle = String(ad.title || ad.position);
    }
    if (a.assignedDepartment) (a as Record<string, unknown>).postDepartment = canonicalDept(String(a.assignedDepartment));
    const app = toApplication(a, studentFor(a, students));
    const t = trainingMap.get(app.id) || trainingMap.get(app.enrollmentNumber);
    if (t) {
      app.trainingId = t.trainingId || String(t._id);
      app.trainingRecord = {
        trainingId: t.trainingId || String(t._id),
        mentorName: t.mentorName || '',
        mentorContact: t.mentorContact || '',
        startDate: t.startDate ? new Date(t.startDate).toISOString() : '',
        endDate: t.endDate ? new Date(t.endDate).toISOString() : '',
        duration: t.duration || 0,
        status: t.status || t.trainingStatus || '',
        feedback: t.feedback || t.remarks || '',
        attendance: t.attendance || t.attendancePercentage || 100,
        performance: t.performance || '',
        remarks: t.remarks || '',
        recommendation: t.recommendation || '',
      };
      
      if (app.status === 'Selected For Training') {
        const trainStatus = String(t.status || t.trainingStatus || '').toUpperCase();
        if (trainStatus === 'COMPLETED') {
          app.status = 'Training Completed';
        } else if (trainStatus === 'ACTIVE') {
          app.status = 'Training In Progress';
        }
        // ASSIGNED (mentor pre-assigned but training not started) → keep
        // 'Selected For Training' so the status doesn't advance prematurely.
      }
    }
    return app;
  });
}

export const mongoApplicationRepo: ApplicationRepository = {
  async list(query: ApplicationQuery) {
    // Read the whole collection then filter/sort/paginate in memory — needed
    // because filters span both our fields and the shared/joined student fields
    // (department, cgpa, name) which live on separate docs.
    const raws = await aggregateCollection('applications');
    let items = await enrich(raws);

    if (query.status) items = items.filter((a) => a.status === query.status);
    // Filter by the post department: the one chosen for the student at Round 1.
    if (query.department)
      items = items.filter((a) => a.postDepartment === query.department);
    if (query.advertisementId)
      items = items.filter((a) => a.advertisementId === query.advertisementId);
    if (query.gender) {
      // Bucket free-text gender by first letter so "Male"/"male"/"M" all match.
      const bucket = (g: unknown): string => {
        const s = String(g ?? '').trim().toLowerCase();
        if (!s) return '';
        if (s[0] === 'm') return 'male';
        if (s[0] === 'f') return 'female';
        return 'other';
      };
      const want = bucket(query.gender);
      items = items.filter((a) => bucket(a.gender) === want);
    }
    if (query.cgpaMin != null) items = items.filter((a) => a.cgpa >= query.cgpaMin!);
    if (query.cgpaMax != null) items = items.filter((a) => a.cgpa <= query.cgpaMax!);
    if (query.dateFrom) items = items.filter((a) => a.appliedDate >= query.dateFrom!);
    if (query.dateTo) items = items.filter((a) => a.appliedDate <= query.dateTo!);
    if (query.search) {
      const rx = searchRegex(query.search);
      items = items.filter(
        (a) => rx.test(a.studentName) || rx.test(a.enrollmentNumber) || rx.test(a.email),
      );
    }

    const key = (query.sortBy ?? 'appliedDate') as keyof Application;
    const mul = query.sortDir === 'asc' ? 1 : -1;
    items.sort((a, b) => {
      const av = a[key] as unknown as string | number;
      const bv = b[key] as unknown as string | number;
      if (av == null) return 1;
      if (bv == null) return -1;
      return av < bv ? -1 * mul : av > bv ? 1 * mul : 0;
    });

    const start = (query.page - 1) * query.limit;
    return paginate(items.slice(start, start + query.limit), items.length, query.page, query.limit);
  },

  async findById(id) {
    const list = await aggregateCollection('applications');
    const doc = list.find(
      (a) => a.id === id || a.applicationId === id || String(a._id) === id
    );
    if (!doc) return null;
    const [app] = await enrich([doc]);
    return app;
  },

  async findManyByIds(ids) {
    const list = await aggregateCollection('applications');
    const docs = list.filter(
      (a) => ids.includes(a.id) || ids.includes(a.applicationId) || ids.includes(String(a._id))
    );
    return enrich(docs);
  },

  async update(id, patch) {
    const shared = patchToShared(patch);
    const queryConds: any[] = [{ id }, { applicationId: id }];
    if (mongoose.Types.ObjectId.isValid(id)) {
      queryConds.push({ _id: id });
    }
    const doc = (await ApplicationModel.findOneAndUpdate(
      { $or: queryConds },
      { $set: { ...shared, updatedAt: nowIso() } },
      { new: true },
    ).lean()) as unknown as Record<string, unknown> | null;
    if (!doc) return null;
    const [app] = await enrich([doc]);
    return app;
  },

  async all() {
    const raws = await aggregateCollection('applications');
    return enrich(raws);
  },
};
