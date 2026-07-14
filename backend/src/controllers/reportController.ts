import type { Request, Response } from 'express';
import type { ReportQuery, ReportType } from '@icmp/shared';
import * as svc from '../services/reportService';
import { actorFrom } from '../middleware/auth';
import { validatedQuery } from '../middleware/validate';
import { recordAudit } from '../services/auditService';
import { ok } from '../utils/http';

/** JSON preview for the Reports page table. */
function makePreview(type: ReportType) {
  return async (req: Request, res: Response) => {
    const table = await svc.previewReport(type, validatedQuery<ReportQuery>(req));
    return ok(res, table);
  };
}

export const previewApplications = makePreview('applications');
export const previewDepartment = makePreview('department');
export const previewSelections = makePreview('selections');
export const previewFinal = makePreview('final');

/** Download endpoint: /api/reports/:type/export?format=excel|csv|pdf */
export async function exportReport(req: Request, res: Response) {
  const type = req.params.type as ReportType;
  const query = validatedQuery<ReportQuery>(req);
  const format = query.format ?? 'excel';
  const file = await svc.generateReport(type, format, query);

  await recordAudit({
    actor: actorFrom(req),
    action: 'REPORT_EXPORTED',
    entity: 'report',
    entityId: `${type}:${format}`,
    newValue: { type, format, filename: file.filename },
  });

  res.setHeader('Content-Type', file.contentType);
  res.setHeader('Content-Disposition', `attachment; filename="${file.filename}"`);
  return res.send(file.buffer);
}
