import { z } from 'zod';
import { DEPARTMENTS, EXPORT_FORMATS, REPORT_TYPES } from '../constants';
import { idSchema, isoDate } from './common';

export const reportQuerySchema = z.object({
  type: z.enum(REPORT_TYPES).optional(),
  format: z.enum(EXPORT_FORMATS).optional(),
  department: z.enum(DEPARTMENTS).optional(),
  advertisementId: idSchema.optional(),
  dateFrom: isoDate.optional(),
  dateTo: isoDate.optional(),
});
export type ReportQuery = z.infer<typeof reportQuerySchema>;
