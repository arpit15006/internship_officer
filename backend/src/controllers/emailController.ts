import type { Request, Response } from 'express';
import type { EmailLogQuery, SendEmailInput } from '@icmp/shared';
import * as svc from '../services/emailService';
import { actorFrom } from '../middleware/auth';
import { validatedQuery } from '../middleware/validate';
import { ok } from '../utils/http';

export async function send(req: Request, res: Response) {
  const result = await svc.sendEmail(actorFrom(req), req.body as SendEmailInput);
  const message = result.preview ? 'Preview generated' : 'Email sent';
  return ok(res, result, message);
}

export async function logs(req: Request, res: Response) {
  const result = await svc.listEmailLogs(validatedQuery<EmailLogQuery>(req));
  return ok(res, result);
}
