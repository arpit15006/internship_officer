import type {
  Advertisement,
  AdvertisementQuery,
  CreateAdvertisementInput,
  UpdateAdvertisementInput,
} from '@icmp/shared';
import mongoose from 'mongoose';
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
 * University-wide "everyone" alias, used by the ad form's "Parul University"
 * master toggle. Resolution order:
 *   1. settings.universityEmailAlias — written by the Admin master seed from
 *      institutes.json, so the college's real alias is a DATA change; then
 *   2. UNIVERSITY_BROADCAST_EMAIL — an env-only escape hatch.
 * If neither is set we send nothing and log loudly, rather than quietly
 * delivering a university-wide broadcast to a hardcoded developer inbox.
 */
async function universityAlias(): Promise<string | null> {
  const db = mongoose.connection.db;
  if (db) {
    try {
      const doc = await db.collection('settings').findOne({ _key: 'singleton' });
      const fromDb = typeof doc?.universityEmailAlias === 'string' ? doc.universityEmailAlias.trim() : '';
      if (fromDb) return fromDb;
    } catch (err) {
      logger.warn('Could not read universityEmailAlias from settings', { err });
    }
  }
  const fromEnv = (process.env.UNIVERSITY_BROADCAST_EMAIL ?? '').trim();
  if (fromEnv) return fromEnv;
  logger.error(
    'No university-wide email alias configured — "Parul University" broadcasts will be skipped. ' +
      'Run the Admin master seed (npm run seed:master) or set UNIVERSITY_BROADCAST_EMAIL.',
  );
  return null;
}

/**
 * Resolve the ad's audience targeting into the set of group email aliases:
 *   - "Parul University" (allInstitutes) → the university-wide alias
 *   - institute with allDepartments      → that institute's all-students alias
 *   - specific departments               → each department's own alias
 * Aliases come from the Admin-owned `institutes` master data; while the college
 * has not supplied real aliases they are placeholders, so the set dedupes to
 * the single placeholder inbox.
 */
async function resolveAudienceAliases(ad: Advertisement): Promise<string[]> {
  const t = ad.targeting;
  // No audience selected => no email. The ad form promises exactly this
  // ("No audience selected — email will be skipped"), so honour it instead of
  // falling back to a catch-all inbox.
  if (!t) return [];
  if (t.allInstitutes) {
    const uni = await universityAlias();
    return uni ? [uni] : [];
  }
  const db = mongoose.connection.db;
  if (!db || !t.institutes?.length) return [];

  const codes = t.institutes.map((i) => i.code);
  const docs = (await db
    .collection('institutes')
    .find({ code: { $in: codes } })
    .toArray()) as unknown as Array<{ code: string; emailAlias?: string; departments?: Array<{ name: string; emailAlias?: string }> }>;
  const byCode = new Map(docs.map((d) => [d.code, d]));

  const aliases = new Set<string>();
  const unresolved: string[] = [];
  for (const sel of t.institutes) {
    const inst = byCode.get(sel.code);
    if (!inst) {
      unresolved.push(sel.code);
      continue;
    }
    if (sel.allDepartments) {
      const alias = inst.emailAlias?.trim();
      if (alias) aliases.add(alias);
      else unresolved.push(sel.code);
    } else {
      for (const name of sel.departments ?? []) {
        const dept = (inst.departments ?? []).find((d) => d.name === name);
        const alias = dept?.emailAlias?.trim();
        if (alias) aliases.add(alias);
        else unresolved.push(`${sel.code}/${name}`);
      }
    }
  }
  // A selected group with no alias is a master-data gap, not a reason to mail
  // an unrelated inbox — surface it instead of silently redirecting.
  if (unresolved.length) {
    logger.error('Advertisement audience has groups with no email alias — those groups were skipped', {
      adId: ad.id,
      unresolved,
    });
  }
  return [...aliases];
}

/**
 * Best-effort "new opportunity" broadcast, fired when an advertisement goes
 * live (Published) AND the poster left the "Send email notification" toggle on.
 * One email per resolved group alias — never per-student. A mail failure must
 * not affect the publish action.
 */
function broadcastNewAdvertisement(ad: Advertisement, actor: ActorContext): void {
  if (ad.sendEmail === false) return; // poster opted out of the email step
  void (async () => {
    const aliases = await resolveAudienceAliases(ad);
    for (const to of aliases) {
      await sendTemplateEmail({
        to,
        toName: 'Students',
        template: 'new_advertisement',
        actor,
        data: {
          role: ad.title,
          department: (ad.placementDepartments ?? []).join(', ') || ad.department,
          vacancy: ad.vacancy,
          stipend: ad.stipend,
          duration: ad.duration,
          requiredSkills: (ad.requiredSkills ?? []).join(', '),
          applicationDeadline: ad.applicationDeadline
            ? String(ad.applicationDeadline).slice(0, 10)
            : '',
          description: ad.description,
          // Student-facing mail: link the STUDENT portal, not the officer one.
          loginUrl: env.studentPortalUrl,
        },
      }).catch((err) => logger.error('new_advertisement broadcast failed', { err, adId: ad.id, to }));
    }
  })();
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
    targeting: clean.targeting,
    sendEmail: clean.sendEmail ?? true,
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

  // An ad saved as Draft and later flipped to Published from the edit screen
  // goes live exactly like one created as Published, so it must broadcast too.
  // Gated on the TRANSITION, so re-saving an already-published ad does not
  // re-send the announcement.
  if (existing.status !== 'Published' && updated.status === 'Published') {
    broadcastNewAdvertisement(updated, actor);
  }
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
