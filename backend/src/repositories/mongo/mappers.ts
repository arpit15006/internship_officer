import type { Application, ApplicationStatus } from '@icmp/shared';
import { clean } from './helpers';
import { canonicalDept } from '../../db/departmentAliases';

/**
 * Mappers for the SHARED `applications` collection. The DB is shared with sibling
 * apps whose schema is the agreed standard:
 *   { id/applicationId, studentId, userId, internshipId, internshipSnapshot,
 *     applicationStatus, assignedDate, duration, reportingTime, appliedDate, timeline[] }
 * plus separate `students` docs { studentId, studentName, enrollmentNumber,
 * department, semester, email, contactNumber, cgpa, skills[], address }.
 *
 * These functions translate that shape <-> the Cell Portal's Application entity
 * so controllers/services stay unchanged.
 */

import { APPLICATION_STATUS } from '@icmp/shared';
import { liveFormData, profileChangedSince } from '../../utils/liveProfile';

// Friend's statuses ↔ our ApplicationStatus.
const STATUS_FROM_SHARED: Record<string, ApplicationStatus> = {
  Pending: APPLICATION_STATUS.APPLIED,
  Applied: APPLICATION_STATUS.APPLIED,
  'Under Review': APPLICATION_STATUS.APPLIED,
  Shortlisted: APPLICATION_STATUS.INTERVIEW_SCHEDULED,
  'Interview Scheduled': APPLICATION_STATUS.INTERVIEW_SCHEDULED,
  'Interview Completed': APPLICATION_STATUS.SELECTED_FOR_TRAINING,
  'Selected For Training': APPLICATION_STATUS.SELECTED_FOR_TRAINING,
  'Training In Progress': APPLICATION_STATUS.TRAINING_IN_PROGRESS,
  'Training Completed': APPLICATION_STATUS.TRAINING_COMPLETED,
  Training: APPLICATION_STATUS.TRAINING_IN_PROGRESS,
  Selected: APPLICATION_STATUS.SELECTED_FOR_TRAINING,
  Rejected: APPLICATION_STATUS.REJECTED,
  'Ready To Join': APPLICATION_STATUS.READY_TO_JOIN,
  Joined: APPLICATION_STATUS.JOINED,
  'Rejected by Department': APPLICATION_STATUS.REJECTED_BY_DEPARTMENT,
  Terminated: APPLICATION_STATUS.TERMINATED,
  'Internship Completed': APPLICATION_STATUS.INTERNSHIP_COMPLETED,
};

const STATUS_TO_SHARED: Record<ApplicationStatus, string> = {
  [APPLICATION_STATUS.APPLIED]: 'Applied',
  [APPLICATION_STATUS.INTERVIEW_SCHEDULED]: 'Interview Scheduled',
  [APPLICATION_STATUS.SELECTED_FOR_TRAINING]: 'Selected For Training',
  [APPLICATION_STATUS.TRAINING_IN_PROGRESS]: 'Training In Progress',
  [APPLICATION_STATUS.TRAINING_COMPLETED]: 'Training Completed',
  [APPLICATION_STATUS.REJECTED]: 'Rejected',
  [APPLICATION_STATUS.READY_TO_JOIN]: 'Ready To Join',
  [APPLICATION_STATUS.JOINED]: 'Joined',
  [APPLICATION_STATUS.REJECTED_BY_DEPARTMENT]: 'Rejected by Department',
  [APPLICATION_STATUS.TERMINATED]: 'Terminated',
  [APPLICATION_STATUS.INTERNSHIP_COMPLETED]: 'Internship Completed',
};

export function statusFromShared(s: unknown): ApplicationStatus {
  return STATUS_FROM_SHARED[String(s)] ?? APPLICATION_STATUS.APPLIED;
}
export function statusToShared(s: ApplicationStatus): string {
  return STATUS_TO_SHARED[s] ?? String(s);
}

export interface SharedStudent {
  studentId?: string;
  id?: string;
  studentName?: string;
  enrollmentNumber?: string;
  department?: string;
  email?: string;
  contactNumber?: string;
  phone?: string;
  cgpa?: number;
  skills?: string[];
  address?: string;
  semester?: number;
}

/**
 * Build a Cell Portal Application entity from a shared app doc + (optional)
 * joined student + internship snapshot. Preserves any of our own extension
 * fields (timeline/rejection/roundOne/attendance/etc.) already stored on the doc.
 */
export function toApplication(
  raw: Record<string, unknown>,
  student?: SharedStudent | null,
): Application {
  const d = clean<Record<string, unknown>>(raw);
  const snap = (d.internshipSnapshot as Record<string, unknown>) ?? {};
  const id = (d.id as string) ?? (d.applicationId as string) ?? '';

  // What the student actually typed on this application lives in formData; it is
  // the authoritative per-application source. Top-level fields on the document
  // are often left blank at apply time (e.g. phone is only copied from the
  // student profile, which may itself be empty), so every displayed string must
  // be able to fall through to the form value. `firstStr` skips null/undefined
  // AND empty/whitespace strings (unlike `??`, which stops at `''`).
  // The submitted form, with any profile edits made after submission laid over it.
  const submittedAt = (d.appliedDate as string) ?? (d.createdAt as string);
  const profileDoc = student as unknown as Record<string, unknown> | null;
  const live = profileChangedSince(profileDoc, submittedAt);
  const fd = liveFormData(d.formData, profileDoc, submittedAt) as Record<string, any>;
  const firstStr = (...vals: unknown[]): string => {
    for (const v of vals) {
      if (v != null && String(v).trim() !== '') return String(v).trim();
    }
    return '';
  };

  const studentName = firstStr(d.studentName, student?.studentName, fd.fullName);
  const enrollmentNumber = firstStr(
    d.enrollmentNumber,
    student?.enrollmentNumber,
    fd.enrollmentNumber,
    d.userId,
  );
  const department = canonicalDept(
    firstStr(d.department, student?.department, fd.departmentName),
  );
  const email = firstStr(d.email, student?.email, fd.email);
  const phone = live
    ? firstStr(fd.contact, d.phone, student?.phone)
    : firstStr(d.phone, student?.contactNumber, student?.phone, fd.contact);
  // CGPA / attendance priority: explicit persisted field → joined student
  // profile → what the student typed on the application form (formData). The
  // top-level fields default to a stored 0, and `??` treats 0 as a real value,
  // so we must skip 0/blank and fall through to the form value. A genuine CGPA
  // or attendance of exactly 0 is "not recorded" in this domain, so this is safe.
  const firstPositive = (...vals: unknown[]): number => {
    for (const v of vals) {
      if (v == null || v === '') continue;
      const n = Number(v);
      if (Number.isFinite(n) && n > 0) return n;
    }
    return 0;
  };
  const cgpa = live ? firstPositive(fd.cgpa, d.cgpa) : firstPositive(d.cgpa, student?.cgpa, fd.cgpa);
  const attendance = live ? firstPositive(fd.attendance, d.attendance) : firstPositive(d.attendance, fd.attendance);

  let education = (d.education as Application['education']) ?? [];
  if (education.length === 0 && d.formData) {
    if (fd.instituteName || fd.departmentName) {
      education = [
        {
          // The form collects the actual degree (B.Tech, BCA, …) — use it.
          // "Semester N" is only a legacy fallback for old records.
          degree: fd.degree || (fd.semester ? `Semester ${fd.semester}` : 'Current Degree'),
          institution: fd.instituteName || 'Parul University',
          year: fd.passingYear || fd.year || new Date().getFullYear().toString(),
          cgpa: fd.cgpa || 0,
        },
      ];
    }
  }

  // Academic detail straight from the application form: per-semester SPI,
  // current semester, backlogs, skills ("tasks you can perform") + languages.
  const spiScores: Record<string, number> = {};
  const rawSpi = (fd.spiScores as Record<string, unknown> | undefined) || {};
  for (const [sem, v] of Object.entries(rawSpi)) {
    const n = Number(v);
    if (v != null && v !== '' && Number.isFinite(n)) spiScores[sem] = n;
  }
  const toNum = (v: unknown): number | null => {
    if (v == null || v === '') return null;
    const n = Number(v);
    return Number.isFinite(n) ? n : null;
  };

  let references = (d.references as Application['references']) ?? [];
  if (references.length === 0 && d.formData) {
    const refsList = [];
    if (fd.reference1Name) {
      refsList.push({
        name: fd.reference1Name,
        designation: fd.reference1Designation || 'Reference 1',
        email: fd.reference1Email || '',
        phone: fd.reference1Contact || fd.reference1Phone || '',
      });
    }
    if (fd.reference2Name) {
      refsList.push({
        name: fd.reference2Name,
        designation: fd.reference2Designation || 'Reference 2',
        email: fd.reference2Email || '',
        phone: fd.reference2Contact || fd.reference2Phone || '',
      });
    }
    if (refsList.length > 0) {
      references = refsList;
    }
  }

  return {
    id,
    advertisementId: (d.advertisementId as string) ?? (d.internshipId as string) ?? '',
    advertisementTitle:
      (d.advertisementTitle as string) ?? (snap.internshipTitle as string) ?? '',
    studentName,
    enrollmentNumber,
    email,
    phone,
    gender: firstStr(fd.gender, (student as Record<string, unknown> | null)?.gender) || null,
    department: department as Application['department'],
    // Filled in by the repo's enrich step from the linked advertisement.
    postDepartment: (d.postDepartment as string) ?? null,
    cgpa,
    attendance,
    spiScores: Object.keys(spiScores).length > 0 ? spiScores : null,
    // The form is the source; the signup profile covers older applications.
    semester: toNum(fd.semester) ?? toNum((student as Record<string, unknown> | null)?.semester),
    backlogs: toNum(fd.backlogs),
    skillsText: (fd.tasksCanPerform as string) || null,
    studentSkills:
      Array.isArray(student?.skills) && student.skills.length > 0 ? student.skills : null,
    languagesKnown: (fd.languagesKnown as string) || null,
    education,
    references,
    resume: (d.resume as Application['resume']) ?? null,
    status: statusFromShared(d.applicationStatus ?? d.status),
    appliedDate: (d.appliedDate as string) ?? (d.createdAt as string) ?? '',
    timeline: (d.timeline as Application['timeline']) ?? [],
    rejection: (d.rejection as Application['rejection']) ?? null,
    roundOne: (d.roundOne as Application['roundOne']) ?? null,
    trainingId: (d.trainingId as string) ?? null,
    assignedCellId: (d.assignedCellId as string) ?? null,
    assignedDepartment: (d.assignedDepartment as string) ?? null,
    termination: (d.termination as Application['termination']) ?? null,
    internshipCompletion: (d.internshipCompletion as Application['internshipCompletion']) ?? null,
    interviewDetails: (d.interviewDetails as Application['interviewDetails']) ?? null,
    interviewResult: (d.interviewResult as Application['interviewResult']) ?? null,
    joiningDetails: (d.joiningDetails as Application['joiningDetails']) ?? null,
    createdAt: (d.createdAt as string) ?? '',
    updatedAt: (d.updatedAt as string) ?? '',
  };
}

/**
 * Translate a Cell Portal Application patch into fields to $set on the shared
 * doc. Our `status` writes to `applicationStatus`; our extension fields
 * (timeline/rejection/roundOne) are stored alongside so we don't lose them.
 */
export function patchToShared(patch: Partial<Application>): Record<string, unknown> {
  const out: Record<string, unknown> = {};
  for (const [k, v] of Object.entries(patch)) {
    if (k === 'status') {
      out.applicationStatus = statusToShared(v as ApplicationStatus);
      out.status = v; // keep our field too for round-trips
    } else {
      out[k] = v;
    }
  }
  return out;
}
