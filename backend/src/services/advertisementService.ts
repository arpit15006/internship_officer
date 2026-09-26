import type {
  Advertisement,
  AdvertisementQuery,
  CreateAdvertisementInput,
  UpdateAdvertisementInput,
} from '@icmp/shared';
import { repos } from '../repositories';
import { makeId, nowIso } from '../utils/ids';
import { sanitizeText } from '../utils/sanitize';
import { AppError, NotFoundError } from '../utils/errors';
import { recordAudit } from './auditService';
import { notify } from './notificationService';
import type { ActorContext } from './context';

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
  // Placement departments (the 78 admin departments). Back-compat: a legacy
  // single `department` becomes a one-element list; at least one is required.
  const placementDepartments = (clean.placementDepartments?.length
    ? clean.placementDepartments
    : clean.department
      ? [clean.department]
      : []
  ).map((d) => sanitizeText(d)).filter(Boolean);
  if (!placementDepartments.length) {
    throw new AppError('Select at least one placement department', 400);
  }
  const ts = nowIso();
  const doc: Advertisement = {
    id: makeId('adv'),
    title: clean.title,
    department: placementDepartments[0],
    placementDepartments,
    vacancy: clean.vacancy,
    minCGPA: clean.minCGPA ?? null,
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
