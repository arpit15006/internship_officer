import { APPLICATION_STATUS, type Application } from '@icmp/shared';
import { repos } from '../repositories';
import { UserModel } from '../db/models';
import { aggregateCollection } from '../utils/compatibility';
import { sendTemplateEmail } from '../email/mailer';
import { AppError } from '../utils/errors';
import type { ActorContext } from './context';

const norm = (s: unknown) => String(s ?? '').trim().toLowerCase();

/**
 * Run an async worker over items with a bounded concurrency. Emails then overlap
 * (instead of one-at-a-time), while the pooled SMTP transport rate-limits actual
 * delivery — turning an N×handshake serial send into a fast parallel one.
 */
async function runPool<T, R>(items: T[], concurrency: number, worker: (item: T) => Promise<R>): Promise<R[]> {
  const results: R[] = new Array(items.length);
  let next = 0;
  const runners = Array.from({ length: Math.min(concurrency, items.length) }, async () => {
    while (next < items.length) {
      const idx = next++;
      results[idx] = await worker(items[idx]);
    }
  });
  await Promise.all(runners);
  return results;
}

export interface CoordinatorRecipient {
  department: string;
  email: string | null;
  coordinatorName: string | null;
  assigned: boolean;
}

/**
 * Resolve the department coordinator's email for each requested department.
 * Prefers the department doc's assigned coordinatorId, falling back to a
 * coordinator user whose `department` matches. Departments with no active
 * coordinator come back with assigned=false (the UI shows the "assign first"
 * hint and only custom mails can be used for them).
 */
export async function resolveCoordinatorRecipients(
  departmentNames: string[],
): Promise<CoordinatorRecipient[]> {
  const depts = await aggregateCollection('departments');
  const deptByName = new Map<string, Record<string, unknown>>();
  for (const d of depts) deptByName.set(norm(d.name), d);

  const coordinators = (await UserModel.find({ role: 'coordinator' }).lean()) as Record<
    string,
    unknown
  >[];
  const byId = new Map<string, Record<string, unknown>>();
  const byDept = new Map<string, Record<string, unknown>>();
  for (const u of coordinators) {
    if (u.isDeleted) continue;
    if (u.status && u.status !== 'active') continue;
    if (u.id) byId.set(String(u.id), u);
    if (u.department) byDept.set(norm(u.department), u);
  }

  return departmentNames.map((name) => {
    const dept = deptByName.get(norm(name));
    let user: Record<string, unknown> | undefined;
    if (dept?.coordinatorId) user = byId.get(String(dept.coordinatorId));
    if (!user) user = byDept.get(norm(name));
    const email = user?.email ? String(user.email) : null;
    return {
      department: name,
      email,
      coordinatorName: user?.name ? String(user.name) : (dept?.coordinatorName as string) ?? null,
      assigned: !!email,
    };
  });
}

/** Officer → coordinators: email a feedback Google Form link. */
export async function sendCoordinatorFeedback(
  _actor: ActorContext,
  input: { departments: string[]; customEmails: string[]; formLink: string },
): Promise<{ sent: number; recipients: string[]; unassignedDepartments: string[] }> {
  const resolved = input.departments.length
    ? await resolveCoordinatorRecipients(input.departments)
    : [];
  const unassignedDepartments = resolved.filter((r) => !r.assigned).map((r) => r.department);

  // Build the recipient set: assigned coordinators (with their dept for the
  // email body) + any custom emails (generic body). De-duplicate by address.
  type R = { email: string; name: string; department: string };
  const seen = new Set<string>();
  const recipients: R[] = [];
  for (const r of resolved) {
    if (r.assigned && r.email && !seen.has(norm(r.email))) {
      seen.add(norm(r.email));
      recipients.push({ email: r.email, name: r.coordinatorName ?? '', department: r.department });
    }
  }
  for (const e of input.customEmails) {
    if (e && !seen.has(norm(e))) {
      seen.add(norm(e));
      recipients.push({ email: e, name: '', department: '' });
    }
  }

  if (recipients.length === 0) {
    throw new AppError(
      'No recipients to send to. Assign a coordinator to the selected department(s) or add a custom email.',
      400,
    );
  }

  const logs = await runPool(recipients, 15, (r) =>
    sendTemplateEmail({
      to: r.email,
      toName: r.name || undefined,
      template: 'coordinator_feedback_request',
      data: { name: r.name || 'Coordinator', department: r.department, formLink: input.formLink },
    }),
  );
  const sent = logs.filter((log) => log.deliveryStatus === 'sent').length;

  return { sent, recipients: recipients.map((r) => r.email), unassignedDepartments };
}

const INTERNING_STATUSES: string[] = [
  APPLICATION_STATUS.JOINED,
  APPLICATION_STATUS.INTERNSHIP_COMPLETED,
];

export interface InterningStudent {
  id: string;
  studentName: string;
  enrollmentNumber: string;
  email: string;
  gender: string | null;
  advertisementTitle: string;
  department: string;
  postDepartment: string | null;
  assignedDepartment: string | null;
  status: string;
}

/** Students whose internship has started (Joined) or completed. */
export async function listInterningStudents(): Promise<InterningStudent[]> {
  // Read a large page then filter to the interning statuses (the repo reads the
  // whole collection anyway; this avoids two round-trips for the two statuses).
  const res = await repos.applications.list({ page: 1, limit: 1000 } as never);
  const items = (res.items ?? []) as Application[];
  return items
    .filter((a) => INTERNING_STATUSES.includes(a.status))
    .map((a) => ({
      id: a.id,
      studentName: a.studentName,
      enrollmentNumber: a.enrollmentNumber,
      email: a.email,
      gender: a.gender ?? null,
      advertisementTitle: a.advertisementTitle,
      department: a.department,
      postDepartment: a.postDepartment ?? null,
      assignedDepartment: a.assignedDepartment ?? null,
      status: a.status,
    }));
}

/** Officer → interning students: email the mandatory feedback Google Form link. */
export async function sendStudentFeedback(
  _actor: ActorContext,
  input: { applicationIds: string[]; formLink: string },
): Promise<{ sent: number; skipped: number }> {
  const apps = await repos.applications.findManyByIds(input.applicationIds);
  const interning = apps.filter((a) => INTERNING_STATUSES.includes(a.status));
  const withEmail = interning.filter((a) => a.email);
  const noEmail = interning.length - withEmail.length;

  const logs = await runPool(withEmail, 15, (a) =>
    sendTemplateEmail({
      to: a.email,
      toName: a.studentName,
      template: 'student_feedback_request',
      data: {
        name: a.studentName,
        role: a.advertisementTitle,
        department: a.assignedDepartment || a.department,
        formLink: input.formLink,
      },
      applicationId: a.id,
    }),
  );
  const sent = logs.filter((log) => log.deliveryStatus === 'sent').length;
  const skipped = noEmail + (withEmail.length - sent);
  return { sent, skipped };
}
