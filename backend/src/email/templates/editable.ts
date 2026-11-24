/**
 * Email templates the Internship Cell edits in Emails → Templates.
 *
 * Every mail this portal sends is one of these. An officer can change the
 * subject and the message text; the branded header and footer stay fixed.
 * Edits live in the `emailTemplates` collection; a template with no saved edit
 * uses the default written here.
 *
 * The message is plain text:
 *   - a blank line starts a new paragraph; a single line break is kept
 *   - **text** is bold
 *   - a paragraph whose lines start with "> " is shown as a highlighted box
 *   - {{placeholder}} is replaced with the value for this mail (escaped)
 *   - {{details}} on its own line is the template's details table
 *   - {{button}} on its own line is the template's link button
 */
import type { EditableEmailTemplate } from '@icmp/shared';
import { EmailTemplateModel, type EmailTemplateOverride } from '../../db/models';
import { logger } from '../../config/logger';
import {
  button,
  callout,
  esc,
  infoTable,
  layout,
  p,
  stripTags,
  type RenderedEmail,
  type TemplateData,
} from './registry';

interface EditableDefinition {
  label: string;
  /** Who receives it — the editor groups templates by this. */
  audience: 'student' | 'internship_cell' | 'coordinator' | 'several';
  description: string;
  placeholders: { key: string; label: string }[];
  /** Rows of the {{details}} table: [row label, placeholder key]. */
  details?: [string, string][];
  /** The {{button}}: its label and the placeholder holding the URL. */
  button?: { label: string; urlKey: string };
  subject: string;
  body: string;
}

const SIGNOFF = 'Warm regards,\n**Internship Cell**\nParul University';

/** Placeholder labels shared by several templates. */
const PH = {
  name: { key: 'name', label: "Recipient's name" },
  studentName: { key: 'name', label: "Student's name" },
  role: { key: 'role', label: 'Post (advertisement title)' },
  enrollment: { key: 'enrollmentNumber', label: 'Enrollment number' },
};

export const EDITABLE_TEMPLATES: Record<string, EditableDefinition> = {
  application_submitted: {
    label: 'Application received',
    audience: 'student',
    description: 'To the student, right after they apply. The application form PDF is attached.',
    placeholders: [PH.studentName, PH.role, { key: 'department', label: "Student's department" }, PH.enrollment],
    details: [['Position', 'role'], ['Department', 'department']],
    subject: 'Application received — {{role}}',
    body: `Dear {{name}},

We have received your application for the **{{role}}** internship. A copy of your application form is attached.

{{details}}

Our team will review your application and keep you informed of the next steps.

${SIGNOFF}`,
  },

  interview_scheduled: {
    label: 'Interview scheduled',
    audience: 'student',
    description: 'To the student, when they are shortlisted and their interview is scheduled.',
    placeholders: [
      PH.studentName,
      PH.role,
      { key: 'interviewDate', label: 'Interview date' },
      { key: 'interviewTime', label: 'Interview time' },
      { key: 'venue', label: 'Interview venue' },
    ],
    details: [['Date', 'interviewDate'], ['Time', 'interviewTime'], ['Venue', 'venue'], ['Position', 'role']],
    subject: 'Interview scheduled — {{role}}',
    body: `Dear {{name}},

Your interview for the **{{role}}** internship has been scheduled. Please find the details below.

{{details}}

Please carry a copy of your resume and a valid photo ID. Arrive at least 15 minutes early.

${SIGNOFF}`,
  },

  rejection: {
    label: 'Application rejected',
    audience: 'student',
    description: 'To the student, when the Internship Cell rejects an application with "notify student" ticked.',
    placeholders: [PH.studentName, PH.role, { key: 'department', label: 'Post department' }],
    subject: 'Update on your application — {{role}}',
    body: `Dear {{name}},

Thank you for applying for the **{{role}}** internship.

After careful consideration, we regret to inform you that you have not been selected to proceed at this time.

We genuinely appreciate your interest and encourage you to apply for future opportunities.

${SIGNOFF}`,
  },

  selected_for_training: {
    label: 'Selected for Round 2',
    audience: 'student',
    description: 'To the student, when Round 1 is done and they are sent to a department for training.',
    placeholders: [PH.studentName, PH.role, { key: 'department', label: 'Training department' }],
    details: [['Position', 'role'], ['Training Department', 'department']],
    subject: 'Selected for Round 2 — {{role}}',
    body: `Dear {{name}},

> Congratulations! You have cleared Round 1 and been **selected for Round 2**.

Based on your performance, you will now proceed to Round 2, the training phase, in the **{{department}}** department.

{{details}}

Further details about your training schedule will follow shortly.

${SIGNOFF}`,
  },

  offer_letter: {
    label: 'Offer letter',
    audience: 'student',
    description: 'To the student, when they are marked Ready To Join. The offer letter PDF is attached.',
    placeholders: [
      PH.studentName,
      PH.role,
      { key: 'department', label: 'Department of the internship' },
      { key: 'joiningDate', label: 'Joining date' },
    ],
    details: [['Position', 'role'], ['Department', 'department'], ['Joining Date', 'joiningDate']],
    subject: 'Your offer letter — {{role}}',
    body: `Dear {{name}},

> Congratulations! Your **offer letter** is attached.

We are pleased to extend an offer for the **{{role}}** internship. Your official offer letter is attached to this email.

{{details}}

${SIGNOFF}`,
  },

  training_completed: {
    label: 'Training completed',
    audience: 'internship_cell',
    description: "To the Internship Cell's inbox, when a department marks a student's Round 2 training complete.",
    placeholders: [
      PH.studentName,
      PH.enrollment,
      PH.role,
      { key: 'department', label: 'Training department' },
    ],
    details: [['Student', 'name'], ['Enrollment No.', 'enrollmentNumber'], ['Position', 'role'], ['Training Department', 'department']],
    subject: 'Training completed — {{name}} · {{role}}',
    body: `**{{name}}** has completed Round 2 training in the **{{department}}** department.

{{details}}

Open the Internship Cell portal to review the evaluation and decide on joining.

${SIGNOFF}`,
  },

  student_joined: {
    label: 'Student joined',
    audience: 'internship_cell',
    description: "To the Internship Cell's inbox, when a student is marked Joined.",
    placeholders: [PH.studentName, PH.enrollment, PH.role, { key: 'department', label: 'Training department' }],
    details: [['Student', 'name'], ['Enrollment No.', 'enrollmentNumber'], ['Position', 'role'], ['Training Department', 'department']],
    subject: 'Student onboarded — {{name}} · {{role}}',
    body: `**{{name}}** has joined the internship for the position of **{{role}}**.

{{details}}

${SIGNOFF}`,
  },

  terminated: {
    label: 'Internship terminated',
    audience: 'several',
    description:
      'When the Internship Cell terminates an internship. The same mail goes to the student, the Internship Cell inbox and the department coordinator.',
    placeholders: [
      PH.name,
      { key: 'studentName', label: "Student's name" },
      PH.role,
      { key: 'department', label: 'Department of the internship' },
      { key: 'terminatedBy', label: 'Terminated by' },
      { key: 'reason', label: 'Reason' },
    ],
    details: [
      ['Student', 'studentName'],
      ['Position', 'role'],
      ['Department', 'department'],
      ['Terminated by', 'terminatedBy'],
      ['Reason', 'reason'],
    ],
    subject: 'Internship terminated — {{role}}',
    body: `Dear {{name}},

We regret to inform you that the internship for the position of **{{role}}** in the {{department}} department has been terminated.

{{details}}

This application is now closed. For any clarification, please contact the Internship Cell.

${SIGNOFF}`,
  },

  internship_completed: {
    label: 'Internship completed',
    audience: 'several',
    description: "When the Internship Cell marks an internship complete. Goes to the student and the department coordinator.",
    placeholders: [
      PH.name,
      { key: 'studentName', label: "Student's name" },
      PH.role,
      { key: 'department', label: 'Department of the internship' },
      { key: 'completedBy', label: 'Completed by' },
      { key: 'remarks', label: 'Remarks' },
    ],
    details: [
      ['Student', 'studentName'],
      ['Position', 'role'],
      ['Department', 'department'],
      ['Completed by', 'completedBy'],
      ['Remarks', 'remarks'],
    ],
    subject: 'Internship completed — {{role}}',
    body: `Dear {{name}},

> Congratulations! The internship for the position of **{{role}}** has been successfully completed.

{{details}}

The completion certificate will be issued physically by the Internship Cell office.

${SIGNOFF}`,
  },

  student_feedback_request: {
    label: 'Feedback request',
    audience: 'student',
    description: 'To every interning student, when the Internship Cell sends the feedback form from the Feedback page.',
    placeholders: [
      PH.studentName,
      PH.role,
      { key: 'department', label: 'Department of the internship' },
      { key: 'formLink', label: 'Feedback form link' },
    ],
    button: { label: 'Fill Feedback Form', urlKey: 'formLink' },
    subject: 'Internship feedback form — mandatory',
    body: `Dear {{name}},

As part of your ongoing internship as **{{role}}** ({{department}}), you are required to submit your internship feedback.

> **It is mandatory to fill this feedback form.** Please complete it at the earliest.

{{button}}

If the button does not work, copy and paste this link into your browser:
{{formLink}}

${SIGNOFF}`,
  },

  coordinator_feedback_request: {
    label: 'Feedback request',
    audience: 'coordinator',
    description: 'To department coordinators, when the Internship Cell sends the feedback form from the Feedback page.',
    placeholders: [
      { key: 'name', label: "Coordinator's name" },
      { key: 'department', label: "Coordinator's department" },
      { key: 'formLink', label: 'Feedback form link' },
    ],
    button: { label: 'Open Feedback Form', urlKey: 'formLink' },
    subject: 'Student internship feedback required — {{department}}',
    body: `Dear {{name}},

The Internship Cell is collecting feedback on the students of **{{department}}** who are currently interning. Kindly share your assessment by filling the feedback form linked below.

{{button}}

If the button does not work, copy and paste this link into your browser:
{{formLink}}

${SIGNOFF}`,
  },
};

/** Sample values for the editor's preview: what a real mail would carry. */
export const PREVIEW_DATA: TemplateData = {
  name: 'Aarav Sharma',
  studentName: 'Aarav Sharma',
  role: 'Social Media Intern',
  department: 'IQAC Cell',
  enrollmentNumber: '2403031570000',
  interviewDate: '2026-12-02',
  interviewTime: '10:30 AM',
  venue: 'CV Raman Building',
  joiningDate: '2026-12-10',
  terminatedBy: 'Internship Cell',
  completedBy: 'Internship Cell',
  reason: 'Did not meet the attendance requirement.',
  remarks: 'Completed all assigned tasks.',
  formLink: 'https://forms.gle/example',
};

export function isEditableTemplate(key: string): boolean {
  return Object.prototype.hasOwnProperty.call(EDITABLE_TEMPLATES, key);
}

const PLACEHOLDER = /\{\{\s*([a-zA-Z]+)\s*\}\}/g;

const valueOf = (data: TemplateData, key: string): string => {
  const v = data[key];
  return v === undefined || v === null ? '' : String(v).trim();
};

/** One paragraph of officer text → HTML: escape, fill placeholders, bold, line breaks. */
function inline(text: string, data: TemplateData): string {
  return esc(text)
    .replace(PLACEHOLDER, (_m, key: string) => {
      const v = valueOf(data, key);
      if (key === 'formLink' && /^https?:\/\//i.test(v)) {
        return `<a href="${esc(v)}" style="color:#4f46e5;word-break:break-all;">${esc(v)}</a>`;
      }
      return esc(v);
    })
    .replace(/\*\*(.+?)\*\*/g, '<strong>$1</strong>')
    .replace(/\n/g, '<br/>');
}

/** Officer text → the email body HTML (inside the fixed branded layout). */
function renderBody(def: EditableDefinition, body: string, data: TemplateData): string {
  return body
    .replace(/\r\n/g, '\n')
    .split(/\n\s*\n/)
    .map((block) => block.trim())
    .filter(Boolean)
    .map((block) => {
      if (/^\{\{\s*details\s*\}\}$/.test(block)) {
        return def.details ? infoTable(def.details.map(([label, key]) => [label, valueOf(data, key)])) : '';
      }
      if (/^\{\{\s*button\s*\}\}$/.test(block)) {
        return def.button ? button(def.button.label, valueOf(data, def.button.urlKey)) : '';
      }
      const lines = block.split('\n');
      if (lines.every((l) => l.startsWith('>'))) {
        return callout(inline(lines.map((l) => l.replace(/^>\s?/, '')).join('\n'), data));
      }
      return p(inline(block, data));
    })
    .join('');
}

function renderSubject(subject: string, data: TemplateData): string {
  return subject
    .replace(PLACEHOLDER, (_m, key: string) => valueOf(data, key))
    .replace(/\s+/g, ' ')
    .trim();
}

/** Render a template from given subject/body text (saved edit, default, or an unsaved draft). */
export function renderEditable(
  key: string,
  text: { subject: string; body: string },
  data: TemplateData,
): RenderedEmail {
  const def = EDITABLE_TEMPLATES[key];
  const subject = renderSubject(text.subject, data);
  const bodyHtml = renderBody(def, text.body, data);
  return { subject, html: layout({ title: subject, bodyHtml, preheader: subject }), text: stripTags(bodyHtml) };
}

async function savedEdit(key: string): Promise<EmailTemplateOverride | null> {
  try {
    return await EmailTemplateModel.findOne({ key }).lean<EmailTemplateOverride>();
  } catch (err) {
    // A database hiccup must not stop the mail: fall back to the default.
    logger.error('Could not load the saved email template; using the default', { err, key });
    return null;
  }
}

/** What a real mail uses: the officer's saved version, or the default. */
export async function renderEditableTemplate(key: string, data: TemplateData): Promise<RenderedEmail> {
  const def = EDITABLE_TEMPLATES[key];
  const saved = await savedEdit(key);
  return renderEditable(key, saved ?? { subject: def.subject, body: def.body }, data);
}

/** Every editable template with its current text, for the editor. */
export async function listEditableTemplates(): Promise<EditableEmailTemplate[]> {
  const saved = await EmailTemplateModel.find({}).lean<EmailTemplateOverride[]>();
  const byKey = new Map(saved.map((s) => [s.key, s]));
  return Object.entries(EDITABLE_TEMPLATES).map(([key, def]) => {
    const edit = byKey.get(key);
    return {
      key,
      label: def.label,
      audience: def.audience,
      description: def.description,
      placeholders: [
        ...def.placeholders,
        ...(def.details ? [{ key: 'details', label: 'Details table (own line)' }] : []),
        ...(def.button ? [{ key: 'button', label: `"${def.button.label}" button (own line)` }] : []),
      ],
      subject: edit?.subject ?? def.subject,
      body: edit?.body ?? def.body,
      defaultSubject: def.subject,
      defaultBody: def.body,
      customised: !!edit,
      updatedAt: edit?.updatedAt ?? null,
      updatedByName: edit?.updatedByName ?? null,
    };
  });
}
