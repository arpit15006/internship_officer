import type {
  Advertisement,
  AdvertisementQuery,
  CreateAdvertisementInput,
  UpdateAdvertisementInput,
} from '@icmp/shared';
import { repos } from '../repositories';
import { env } from '../config/env';
import { logger } from '../config/logger';
import { makeId, nowIso } from '../utils/ids';
import { sanitizeText } from '../utils/sanitize';
import { AppError, NotFoundError } from '../utils/errors';
import { recordAudit } from './auditService';
import { notify } from './notificationService';
import { sendTemplateEmail } from '../email/mailer';
import type { ActorContext } from './context';

/**
 * Best-effort "new opportunity" broadcast email, fired when an advertisement goes
 * live (Published). For now it targets a single configurable inbox
 * (env.email.adBroadcast — default arpit6814@gmail.com); swap it for the
 * college's universal fan-out address via ADVERTISEMENT_BROADCAST_EMAIL later.
 * Never throws — a mail failure must not affect the publish action.
 */
function broadcastNewAdvertisement(ad: Advertisement, actor: ActorContext): void {
  void sendTemplateEmail({
    to: env.email.adBroadcast,
    toName: 'Students',
    template: 'new_advertisement',
    actor,
    data: {
      role: ad.title,
      department: ad.department,
      vacancy: ad.vacancy,
      stipend: ad.stipend,
      duration: ad.duration,
      requiredSkills: (ad.requiredSkills ?? []).join(', '),
      applicationDeadline: ad.applicationDeadline
        ? String(ad.applicationDeadline).slice(0, 10)
        : '',
      description: ad.description,
      loginUrl: env.frontendOrigin,
    },
  }).catch((err) => logger.error('new_advertisement broadcast failed', { err, adId: ad.id }));
}

function sanitizeAdInput<T extends Partial<CreateAdvertisementInput>>(input: T): T {
  const out: T = { ...input };
  for (const key of ['title', 'stipend', 'duration', 'description', 'responsibilities', 'eligibilityCriteria', 'venue'] as const) {
    if (typeof (out as Record<string, unknown>)[key] === 'string') {
      (out as Record<string, unknown>)[key] = sanitizeText((out as Record<string, unknown>)[key]);
    }
  }
  if (Array.isArray(out.requiredSkills)) {
    out.requiredSkills = out.requiredSkills.map((s: string) => sanitizeText(s)).filter(Boolean);
  }
  return out;
}

export async function listAdvertisements(query: AdvertisementQuery) {
  return repos.advertisements.list(query);
}

export async function getAdvertisement(id: string): Promise<Advertisement> {
  const ad = await repos.advertisements.findById(id);
  if (!ad || ad.isDeleted) throw new NotFoundError('Advertisement');
  return ad;
}

export async function createAdvertisement(
  actor: ActorContext,
  input: CreateAdvertisementInput,
): Promise<Advertisement> {
  const clean = sanitizeAdInput(input);
  const ts = nowIso();
  const doc: Advertisement = {
    id: makeId('adv'),
    title: clean.title,
    department: clean.department,
    vacancy: clean.vacancy,
    stipend: clean.stipend ?? '',
    duration: clean.duration ?? '',
    requiredSkills: clean.requiredSkills ?? [],
    description: clean.description ?? '',
    responsibilities: clean.responsibilities ?? '',
    eligibilityCriteria: clean.eligibilityCriteria ?? '',
    interviewDate: clean.interviewDate,
    interviewTime: clean.interviewTime,
    venue: clean.venue ?? '',
    applicationDeadline: clean.applicationDeadline,
    status: clean.status ?? 'Draft',
    createdBy: actor.userId,
    createdByName: actor.userName,
    isDeleted: false,
    deletedAt: null,
    applicationsCount: 0,
    createdAt: ts,
    updatedAt: ts,
  };

  const saved = await repos.advertisements.create(doc);
  await recordAudit({
    actor,
    action: 'ADVERTISEMENT_CREATED',
    entity: 'advertisement',
    entityId: saved.id,
    newValue: saved,
  });
  await notify({
    title: 'Advertisement created',
    message: `"${saved.title}" (${saved.department}) was created.`,
    type: 'advertisement',
    entityId: saved.id,
    link: `/advertisements/${saved.id}`,
  });
  // If created directly as Published (not a Draft), broadcast it immediately.
  if (saved.status === 'Published') {
    broadcastNewAdvertisement(saved, actor);
  }
  return saved;
}

export async function updateAdvertisement(
  actor: ActorContext,
  id: string,
  input: UpdateAdvertisementInput,
): Promise<Advertisement> {
  const existing = await getAdvertisement(id);
  const clean = sanitizeAdInput(input);
  const updated = await repos.advertisements.update(id, clean);
  if (!updated) throw new NotFoundError('Advertisement');

  await recordAudit({
    actor,
    action: 'ADVERTISEMENT_EDITED',
    entity: 'advertisement',
    entityId: id,
    previousValue: existing,
    newValue: updated,
  });
  return updated;
}

async function transitionStatus(
  actor: ActorContext,
  id: string,
  status: Advertisement['status'],
  action: 'ADVERTISEMENT_CLOSED' | 'ADVERTISEMENT_ARCHIVED',
): Promise<Advertisement> {
  const existing = await getAdvertisement(id);
  const updated = await repos.advertisements.update(id, { status });
  if (!updated) throw new NotFoundError('Advertisement');
  await recordAudit({
    actor,
    action,
    entity: 'advertisement',
    entityId: id,
    previousValue: { status: existing.status },
    newValue: { status },
  });
  return updated;
}

export function closeAdvertisement(actor: ActorContext, id: string) {
  return transitionStatus(actor, id, 'Closed', 'ADVERTISEMENT_CLOSED');
}

export function archiveAdvertisement(actor: ActorContext, id: string) {
  return transitionStatus(actor, id, 'Archived', 'ADVERTISEMENT_ARCHIVED');
}

export async function publishAdvertisement(actor: ActorContext, id: string): Promise<Advertisement> {
  const existing = await getAdvertisement(id);
  if (existing.status !== 'Draft') {
    throw new AppError('Only Draft advertisements can be published', 400);
  }
  const updated = await repos.advertisements.update(id, { status: 'Published' });
  if (!updated) throw new NotFoundError('Advertisement');
  await recordAudit({
    actor,
    action: 'ADVERTISEMENT_EDITED',
    entity: 'advertisement',
    entityId: id,
    previousValue: { status: 'Draft' },
    newValue: { status: 'Published' },
  });
  await notify({
    title: 'Advertisement published',
    message: `"${updated.title}" was published.`,
    type: 'advertisement',
    entityId: id,
    link: `/advertisements/${id}`,
  });
  // New opportunity is live → broadcast the "new advertisement" email.
  broadcastNewAdvertisement(updated, actor);
  return updated;
}

/** Soft delete — flag + timestamp, never physically removed. */
export async function deleteAdvertisement(
  actor: ActorContext,
  id: string,
): Promise<void> {
  const existing = await getAdvertisement(id);
  await repos.advertisements.update(id, {
    isDeleted: true,
    deletedAt: nowIso(),
  });
  await recordAudit({
    actor,
    action: 'ADVERTISEMENT_DELETED',
    entity: 'advertisement',
    entityId: id,
    previousValue: { isDeleted: false },
    newValue: { isDeleted: true },
  });
  await notify({
    title: 'Advertisement deleted',
    message: `"${existing.title}" was moved to trash (soft delete).`,
    type: 'advertisement',
    entityId: id,
    link: null,
  });
}
