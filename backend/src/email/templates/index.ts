import type { Advertisement, Application, EmailTemplate } from '@icmp/shared';
import { esc, renderLifecycleTemplate, type TemplateData } from './registry';

export interface RenderedEmail {
  subject: string;
  html: string;
  text: string;
}

/** Map an application (+ its advertisement) onto the generic template data shape. */
function appToTemplateData(app: Application, ad: Advertisement | null): TemplateData {
  const anyAd = (ad ?? {}) as Record<string, unknown>;
  return {
    name: app.studentName,
    role: ad?.title ?? app.advertisementTitle,
    company: (anyAd.company as string) ?? (anyAd.organization as string) ?? '',
    department: ad?.department ?? app.department,
    enrollmentNumber: app.enrollmentNumber,
    email: app.email,
    interviewDate: (anyAd.interviewDate as string)?.slice(0, 10),
    interviewTime: anyAd.interviewTime as string,
    venue: anyAd.venue as string,
  };
}

function layout(title: string, bodyHtml: string): string {
  return `<!doctype html>
<html>
  <body style="margin:0;background:#f4f5f7;font-family:Segoe UI,Roboto,Helvetica,Arial,sans-serif;color:#1f2430;">
    <table role="presentation" width="100%" cellpadding="0" cellspacing="0" style="padding:24px 0;">
      <tr><td align="center">
        <table role="presentation" width="560" cellpadding="0" cellspacing="0" style="background:#ffffff;border:1px solid #e6e8eb;border-radius:12px;overflow:hidden;">
          <tr><td style="background:#4f46e5;padding:20px 28px;">
            <span style="color:#ffffff;font-size:16px;font-weight:600;letter-spacing:.2px;">Internship Cell</span>
          </td></tr>
          <tr><td style="padding:28px;">
            <h1 style="margin:0 0 14px;font-size:20px;font-weight:600;">${title}</h1>
            ${bodyHtml}
          </td></tr>
          <tr><td style="padding:18px 28px;border-top:1px solid #eef0f2;color:#8a93a2;font-size:12px;">
            This is an automated message from the Internship Cell Management Portal.
          </td></tr>
        </table>
      </td></tr>
    </table>
  </body>
</html>`;
}

function p(text: string) {
  return `<p style="margin:0 0 14px;font-size:14px;line-height:1.6;">${text}</p>`;
}

const stripTags = (html: string) =>
  html
    .replace(/<[^>]+>/g, '')
    .replace(/\s+\n/g, '\n')
    .replace(/\n{3,}/g, '\n\n')
    .trim();

export function renderTemplate(
  template: EmailTemplate,
  app: Application,
  ad: Advertisement | null,
): RenderedEmail {
  // Every value below reaches an HTML body and, through the officer preview,
  // a rendered frame. They come from the SHARED applications/advertisements
  // collections, which the Student portal writes — studentName in particular is
  // whatever a self-registering user typed. Escape at the boundary.
  const role = esc(ad?.title ?? app.advertisementTitle);
  const dept = esc(ad?.department ?? app.department);
  const studentName = esc(app.studentName);
  const interview = ad
    ? esc(`${ad.interviewDate?.slice(0, 10)} at ${ad.interviewTime}${ad.venue ? `, ${ad.venue}` : ''}`)
    : '';

  let subject = '';
  let body = '';

  switch (template) {
    case 'shortlist':
      subject = `You have been shortlisted — ${role}`;
      body =
        p(`Dear ${studentName},`) +
        p(`Congratulations! You have been <strong>shortlisted</strong> for the <strong>${role}</strong> internship (${dept}).`) +
        p(`Our team will share the next steps with you shortly. Please keep an eye on your inbox.`) +
        p(`Best regards,<br/>Internship Cell`);
      break;
    case 'interview_call':
      subject = `Interview call — ${role}`;
      body =
        p(`Dear ${studentName},`) +
        p(`You are invited to attend the interview for the <strong>${role}</strong> internship (${dept}).`) +
        (interview ? p(`<strong>Schedule:</strong> ${interview}`) : '') +
        p(`Please carry a copy of your resume and a valid ID. We look forward to meeting you.`) +
        p(`Best regards,<br/>Internship Cell`);
      break;
    case 'rejection':
      subject = `Update on your application — ${role}`;
      body =
        p(`Dear ${studentName},`) +
        p(`Thank you for applying for the <strong>${role}</strong> internship (${dept}).`) +
        p(`After careful consideration, we regret to inform you that you have not been selected to proceed at this time.`) +
        p(`We genuinely appreciate your interest and encourage you to apply for future opportunities.`) +
        p(`Best regards,<br/>Internship Cell`);
      break;
    case 'round_completion':
      subject = `Round 1 completed — ${role}`;
      body =
        p(`Dear ${studentName},`) +
        p(`This is to confirm that you have completed <strong>Round 1</strong> for the <strong>${role}</strong> internship (${dept}).`) +
        (app.roundOne
          ? p(`<strong>Date:</strong> ${esc(app.roundOne.date)}<br/><strong>Time:</strong> ${esc(app.roundOne.time)}<br/><strong>Venue:</strong> ${esc(app.roundOne.venue)}` +
              (app.roundOne.contactPerson ? `<br/><strong>Contact Person:</strong> ${esc(app.roundOne.contactPerson)}` : ''))
          : '') +
        p(`We will notify you about the outcome and any subsequent rounds soon.`) +
        p(`Best regards,<br/>Internship Cell`);
      break;
  }

  // Templates not handled by the legacy switch (offer_letter, welcome, and every
  // new lifecycle template) are rendered by the shared branded registry. This
  // fixes the previous offer_letter case which rendered an empty subject/body.
  if (!subject) {
    const rendered = renderLifecycleTemplate(template, appToTemplateData(app, ad));
    if (rendered) return rendered;
  }

  const html = layout(subject, body);
  return { subject, html, text: stripTags(body) };
}
