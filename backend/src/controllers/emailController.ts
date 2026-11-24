import type { Request, Response } from 'express';
import type { EmailLogQuery, SaveEmailTemplateInput } from '@icmp/shared';
import * as svc from '../services/emailService';
import * as templates from '../services/emailTemplateService';
import { actorFrom } from '../middleware/auth';
import { validatedQuery } from '../middleware/validate';
import { ok } from '../utils/http';

export async function logs(req: Request, res: Response) {
  const result = await svc.listEmailLogs(validatedQuery<EmailLogQuery>(req));
  return ok(res, result);
}

export async function listTemplates(_req: Request, res: Response) {
  return ok(res, await templates.listTemplates());
}

export async function saveTemplate(req: Request, res: Response) {
  const result = await templates.saveTemplate(actorFrom(req), req.params.key, req.body as SaveEmailTemplateInput);
  return ok(res, result, 'Template saved');
}

export async function resetTemplate(req: Request, res: Response) {
  const result = await templates.resetTemplate(actorFrom(req), req.params.key);
  return ok(res, result, 'Template reset to default');
}

export async function previewTemplate(req: Request, res: Response) {
  return ok(res, templates.previewTemplate(req.params.key, req.body as SaveEmailTemplateInput));
}
