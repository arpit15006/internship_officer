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

// Friend's statuses ↔ our ApplicationStatus. "Training" (post-round) maps to
// Round1Completed for our portal's view; unknown → Pending.
const STATUS_FROM_SHARED: Record<string, ApplicationStatus> = {
  Pending: 'Pending',
  'Under Review': 'Under Review',
  Shortlisted: 'Shortlisted',
  Rejected: 'Rejected',
  Round1Completed: 'Round1Completed',
  Training: 'Round1Completed',
  Selected: 'Round1Completed',
};

const STATUS_TO_SHARED: Record<ApplicationStatus, string> = {
  Pending: 'Pending',
  'Under Review': 'Under Review',
  Shortlisted: 'Shortlisted',
  Rejected: 'Rejected',
  Round1Completed: 'Round1Completed',
};

export function statusFromShared(s: unknown): ApplicationStatus {
  return STATUS_FROM_SHARED[String(s)] ?? 'Pending';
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

  const studentName =
    (d.studentName as string) ?? student?.studentName ?? '';
  const enrollmentNumber =
    (d.enrollmentNumber as string) ?? student?.enrollmentNumber ?? (d.userId as string) ?? '';
  const department = canonicalDept(
    (d.department as string) ?? student?.department ?? '',
  );
  const email = (d.email as string) ?? student?.email ?? '';
  const phone =
    (d.phone as string) ?? student?.contactNumber ?? student?.phone ?? '';
  const cgpa = (d.cgpa as number) ?? student?.cgpa ?? 0;

  let education = (d.education as Application['education']) ?? [];
  if (education.length === 0 && d.formData) {
    const fd = d.formData as Record<string, any>;
    if (fd.instituteName || fd.departmentName) {
      education = [
        {
          degree: fd.semester ? `Semester ${fd.semester}` : 'Current Degree',
          institution: fd.instituteName || 'Parul University',
          year: fd.passingYear || fd.year || new Date().getFullYear().toString(),
          cgpa: fd.cgpa || 0,
        },
      ];
    }
  }

  let references = (d.references as Application['references']) ?? [];
  if (references.length === 0 && d.formData) {
    const fd = d.formData as Record<string, any>;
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
    department: department as Application['department'],
    cgpa,
    attendance: (d.attendance as number) ?? 0,
    education,
    references,
    resume: (d.resume as Application['resume']) ?? null,
    status: statusFromShared(d.applicationStatus ?? d.status),
    appliedDate: (d.appliedDate as string) ?? (d.createdAt as string) ?? '',
    timeline: (d.timeline as Application['timeline']) ?? [],
    rejection: (d.rejection as Application['rejection']) ?? null,
    roundOne: (d.roundOne as Application['roundOne']) ?? null,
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
