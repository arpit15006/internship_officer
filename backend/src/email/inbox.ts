import mongoose from 'mongoose';
import { env } from '../config/env';
import { logger } from '../config/logger';

/**
 * The Internship Cell's own inbox, which receives the milestone mails
 * (training completed, student joined, terminate alerts).
 *
 * Order: Admin → System Settings → Email → "Internship Cell Inbox"
 * (`settings.email.internshipCellInbox`), then COORDINATOR_EMAIL from the env.
 * Read like the SMTP settings: cached for 60 s, so a change in Admin reaches
 * this backend within a minute without a restart. The Coordinator backend has
 * the same helper (server/services/email/inbox.js).
 */
const TTL_MS = 60_000;
const EMAIL = /^[^\s<>@]+@[^\s<>@]+\.[^\s<>@]+$/;
let cached: { value: string; at: number } | null = null;

export async function internshipCellInbox(): Promise<string> {
  if (cached && Date.now() - cached.at < TTL_MS) return cached.value;
  let fromSettings = '';
  try {
    const db = mongoose.connection.db;
    if (db) {
      const s = (await db.collection('settings').findOne({ _key: 'singleton' })) as { email?: { internshipCellInbox?: unknown } } | null;
      const v = s?.email?.internshipCellInbox;
      if (typeof v === 'string' && EMAIL.test(v.trim())) fromSettings = v.trim();
    }
  } catch (err) {
    logger.warn('Could not read the Internship Cell inbox setting — using environment', { err });
  }
  const value = fromSettings || env.email.coordinator;
  cached = { value, at: Date.now() };
  return value;
}
