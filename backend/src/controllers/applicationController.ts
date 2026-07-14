import type { Request, Response } from 'express';
import type {
  ApplicationQuery,
  BulkRejectInput,
  BulkShortlistInput,
  RejectInput,
  RoundCompleteInput,
  ShortlistInput,
} from '@icmp/shared';
import * as svc from '../services/applicationService';
import { actorFrom } from '../middleware/auth';
import { validatedQuery } from '../middleware/validate';
import { ok } from '../utils/http';

export async function list(req: Request, res: Response) {
  const result = await svc.listApplications(validatedQuery<ApplicationQuery>(req));
  return ok(res, result);
}

export async function getOne(req: Request, res: Response) {
  const app = await svc.getApplication(req.params.id);
  return ok(res, app);
}

export async function shortlist(req: Request, res: Response) {
  const body = req.body as ShortlistInput;
  const app = await svc.shortlistApplication(actorFrom(req), req.params.id, {
    note: body.note,
    notifyStudent: body.notifyStudent,
    forwardToCoordinator: body.forwardToCoordinator,
  });
  return ok(res, app, 'Application shortlisted');
}

export async function reject(req: Request, res: Response) {
  const app = await svc.rejectApplication(actorFrom(req), req.params.id, req.body as RejectInput);
  return ok(res, app, 'Application rejected');
}

export async function roundComplete(req: Request, res: Response) {
  const app = await svc.completeRound1(
    actorFrom(req),
    req.params.id,
    req.body as RoundCompleteInput,
  );
  return ok(res, app, 'Round 1 marked complete');
}

export async function bulkShortlist(req: Request, res: Response) {
  const body = req.body as BulkShortlistInput;
  const result = await svc.bulkShortlist(actorFrom(req), body.ids, { note: body.note });
  return ok(res, result, `${result.updated} application(s) shortlisted`);
}

export async function bulkReject(req: Request, res: Response) {
  const body = req.body as BulkRejectInput;
  const result = await svc.bulkReject(actorFrom(req), body.ids, {
    reason: body.reason,
    detail: body.detail,
    notifyStudent: false,
  });
  return ok(res, result, `${result.updated} application(s) rejected`);
}
