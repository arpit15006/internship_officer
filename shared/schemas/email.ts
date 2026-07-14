import { z } from 'zod';
import { EMAIL_TEMPLATES } from '../constants';
import { idSchema, longText, noHtmlString, paginationQuery } from './common';

/**
 * Send an email against an application using a template.
 * `preview: true` renders the email and returns HTML without actually sending.
 */
export const sendEmailSchema = z.object({
  applicationId: idSchema,
  template: z.enum(EMAIL_TEMPLATES),
  subjectOverride: noHtmlString(200).optional(),
  messageOverride: longText(10000).optional(),
  preview: z.coerce.boolean().optional().default(false),
});
export type SendEmailInput = z.infer<typeof sendEmailSchema>;

export const emailLogQuerySchema = paginationQuery.extend({
  template: z.enum(EMAIL_TEMPLATES).optional(),
  search: z.string().trim().max(120).optional(),
});
export type EmailLogQuery = z.infer<typeof emailLogQuerySchema>;
