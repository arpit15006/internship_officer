import type { Request, Response } from 'express';
import type { CoordinatorFeedbackInput, StudentFeedbackInput } from '@icmp/shared';
import * as svc from '../services/feedbackService';
import { actorFrom } from '../middleware/auth';
import { ok } from '../utils/http';

/** GET /api/feedback/interning-students */
export async function interningStudents(_req: Request, res: Response) {
  return ok(res, await svc.listInterningStudents());
}

/** GET /api/feedback/coordinator-recipients?departments=a,b */
export async function coordinatorRecipients(req: Request, res: Response) {
  const departments = String(req.query.departments ?? '')
    .split(',')
    .map((s) => s.trim())
    .filter(Boolean);
  return ok(res, await svc.resolveCoordinatorRecipients(departments));
}

/** POST /api/feedback/coordinator */
export async function sendCoordinator(req: Request, res: Response) {
  const body = req.body as CoordinatorFeedbackInput;
  const result = await svc.sendCoordinatorFeedback(actorFrom(req), {
    departments: body.departments ?? [],
    customEmails: body.customEmails ?? [],
    formLink: body.formLink,
  });
  return ok(res, result, `Feedback sent to ${result.sent} recipient(s).`);
}

/** POST /api/feedback/students */
export async function sendStudents(req: Request, res: Response) {
  const body = req.body as StudentFeedbackInput;
  const result = await svc.sendStudentFeedback(actorFrom(req), {
    applicationIds: body.applicationIds,
    formLink: body.formLink,
  });
  return ok(res, result, `Feedback form sent to ${result.sent} student(s).`);
}
