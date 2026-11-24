import { z } from 'zod';
import { EMAIL_TEMPLATES } from '../constants';
import { idSchema, longText, noHtmlString, paginationQuery, requiredText } from './common';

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

/**
 * An officer's edit of one email template (Emails → Templates). Plain text with
 * {{placeholders}}; the branded header and footer are not editable.
 */
export const saveEmailTemplateSchema = z.object({
  subject: requiredText('Subject', 1, 200),
  body: requiredText('Message', 1, 10000),
});
export type SaveEmailTemplateInput = z.infer<typeof saveEmailTemplateSchema>;
