import type { EditableEmailTemplate, EmailTemplatePreview, SaveEmailTemplateInput } from '@icmp/shared';
import { EmailTemplateModel } from '../db/models';
import {
  EDITABLE_TEMPLATES,
  PREVIEW_DATA,
  isEditableTemplate,
  listEditableTemplates,
  renderEditable,
} from '../email/templates/editable';
import { NotFoundError } from '../utils/errors';
import { nowIso } from '../utils/ids';
import { recordAudit } from './auditService';
import type { ActorContext } from './context';

function assertKnown(key: string): void {
  if (!isEditableTemplate(key)) throw new NotFoundError('Email template');
}

export async function listTemplates(): Promise<EditableEmailTemplate[]> {
  return listEditableTemplates();
}

/** Save the officer's version. Saving text identical to the default just clears the edit. */
export async function saveTemplate(
  actor: ActorContext,
  key: string,
  input: SaveEmailTemplateInput,
): Promise<EditableEmailTemplate> {
  assertKnown(key);
  const def = EDITABLE_TEMPLATES[key];
  const previous = await EmailTemplateModel.findOne({ key }).lean();
  if (input.subject === def.subject && input.body === def.body) {
    await EmailTemplateModel.deleteOne({ key });
  } else {
    await EmailTemplateModel.updateOne(
      { key },
      {
        $set: {
          subject: input.subject,
          body: input.body,
          updatedAt: nowIso(),
          updatedBy: actor.userId,
          updatedByName: actor.userName,
        },
      },
      { upsert: true },
    );
  }
  await recordAudit({
    actor,
    action: 'EMAIL_TEMPLATE_UPDATED',
    entity: 'email_template',
    entityId: key,
    previousValue: previous ? { subject: previous.subject, body: previous.body } : { default: true },
    newValue: { subject: input.subject, body: input.body },
  });
  return (await listEditableTemplates()).find((t) => t.key === key)!;
}

/** Back to the built-in default. */
export async function resetTemplate(actor: ActorContext, key: string): Promise<EditableEmailTemplate> {
  assertKnown(key);
  const previous = await EmailTemplateModel.findOneAndDelete({ key }).lean();
  if (previous) {
    await recordAudit({
      actor,
      action: 'EMAIL_TEMPLATE_RESET',
      entity: 'email_template',
      entityId: key,
      previousValue: { subject: previous.subject, body: previous.body },
      newValue: { default: true },
    });
  }
  return (await listEditableTemplates()).find((t) => t.key === key)!;
}

/** Render unsaved text with sample values — nothing is sent. */
export function previewTemplate(key: string, input: SaveEmailTemplateInput): EmailTemplatePreview {
  assertKnown(key);
  const { subject, html } = renderEditable(key, input, PREVIEW_DATA);
  return { subject, html };
}
