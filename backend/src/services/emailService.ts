import type {
  Advertisement,
  Application,
  EmailLog,
  EmailLogQuery,
  EmailTemplate,
  SendEmailInput,
} from '@icmp/shared';
import { repos } from '../repositories';
import { env } from '../config/env';
import { logger } from '../config/logger';
import { sendWithRetry } from '../email/mailer';
import type { EmailAttachment } from '../email/provider';
import { renderTemplate } from '../email/templates';
import { renderOfferLetter } from './documentService';
import { makeId, nowIso } from '../utils/ids';
import { sanitizeText } from '../utils/sanitize';
import { NotFoundError } from '../utils/errors';
import { recordAudit } from './auditService';
import { notify } from './notificationService';
import type { ActorContext } from './context';

export interface EmailPreview {
  preview: true;
  subject: string;
  html: string;
  text: string;
  recipient: string;
}

export interface EmailSent {
  preview: false;
  log: EmailLog;
}

/**
 * Core dispatch: render a template, send it, log it (always — even failures),
 * audit + notify. Shared by the HTTP send endpoint and the application-action
 * auto-emails. Returns the persisted EmailLog.
 */
export async function dispatchTemplateEmail(params: {
  actor: ActorContext;
  app: Application;
  ad: Advertisement | null;
  template: EmailTemplate;
  subjectOverride?: string;
  messageOverride?: string;
}): Promise<EmailLog> {
  const { actor, app, ad, template } = params;
  const rendered = renderTemplate(template, app, ad);
  const subject = params.subjectOverride ? sanitizeText(params.subjectOverride) : rendered.subject;
  const html = params.messageOverride
    ? `<div>${sanitizeText(params.messageOverride).replace(/\n/g, '<br/>')}</div>`
    : rendered.html;
  const text = params.messageOverride ? sanitizeText(params.messageOverride) : rendered.text;

  // The offer letter email carries the generated offer-letter PDF as an
  // attachment. Best-effort: if rendering fails, the email still goes out.
  const attachments: EmailAttachment[] = [];
  if (template === 'offer_letter') {
    try {
      const bytes = await renderOfferLetter(app as unknown as Record<string, unknown>);
      attachments.push({
        filename: `Offer_Letter_${app.enrollmentNumber || app.id}.pdf`,
        content: Buffer.from(bytes),
        contentType: 'application/pdf',
      });
    } catch (err) {
      logger.error('offer_letter PDF render failed (sending without attachment)', { err, applicationId: app.id });
    }
  }

  const result = await sendWithRetry({
    to: app.email,
    subject,
    html,
    text,
    attachments: attachments.length ? attachments : undefined,
  });

  const log: EmailLog = {
    id: makeId('eml'),
    recipient: app.email,
    recipientName: app.studentName,
    applicationId: app.id,
    template,
    subject,
    sentBy: actor.userId,
    sentByName: actor.userName,
    sentAt: nowIso(),
    deliveryStatus: result.status,
    previewUrl: result.previewUrl,
    error: result.error,
    provider: env.email.provider,
    messageId: result.messageId,
    retryCount: result.retryCount,
  };

  // Always log — even failures. Email logs are never deleted.
  await repos.emails.append(log);
  await recordAudit({
    actor,
    action: 'EMAIL_SENT',
    entity: 'email',
    entityId: log.id,
    newValue: { template: log.template, recipient: log.recipient, deliveryStatus: log.deliveryStatus },
  });
  await notify({
    title: 'Email sent',
    message: `${template.replace('_', ' ')} email sent to ${app.studentName}.`,
    type: 'email',
    entityId: log.id,
    link: '/emails',
  });

  return log;
}

export async function sendEmail(
  actor: ActorContext,
  input: SendEmailInput,
): Promise<EmailPreview | EmailSent> {
  const app = await repos.applications.findById(input.applicationId);
  if (!app) throw new NotFoundError('Application');
  const ad = await repos.advertisements.findById(app.advertisementId);

  // Preview mode — render only, do NOT send or log a delivery.
  if (input.preview) {
    const rendered = renderTemplate(input.template, app, ad ?? null);
    const subject = input.subjectOverride ? sanitizeText(input.subjectOverride) : rendered.subject;
    const html = input.messageOverride
      ? `<div>${sanitizeText(input.messageOverride).replace(/\n/g, '<br/>')}</div>`
      : rendered.html;
    const text = input.messageOverride ? sanitizeText(input.messageOverride) : rendered.text;
    return { preview: true, subject, html, text, recipient: app.email };
  }

  const log = await dispatchTemplateEmail({
    actor,
    app,
    ad: ad ?? null,
    template: input.template,
    subjectOverride: input.subjectOverride,
    messageOverride: input.messageOverride,
  });
  return { preview: false, log };
}

/**
 * Best-effort auto-email triggered by an application action (shortlist / reject /
 * round-complete). Never throws — a delivery failure must not roll back the action
 * (it is still recorded in the email log with status "failed").
 */
export async function autoNotifyStudent(
  actor: ActorContext,
  app: Application,
  template: EmailTemplate,
): Promise<void> {
  try {
    const ad = await repos.advertisements.findById(app.advertisementId);
    await dispatchTemplateEmail({ actor, app, ad: ad ?? null, template });
  } catch (err) {
    logger.error('autoNotifyStudent failed', { err, applicationId: app.id, template });
  }
}

export async function listEmailLogs(query: EmailLogQuery) {
  return repos.emails.list(query);
}
