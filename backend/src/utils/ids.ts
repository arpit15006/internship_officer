import { randomUUID } from 'crypto';

/**
 * Prefixed sequential-ish IDs for the mock phase (e.g. `adv_a1b2c3`).
 * Mongo will replace these with ObjectIds; consumers treat ids as opaque strings,
 * so the switch is transparent.
 */
export function makeId(prefix: string): string {
  return `${prefix}_${randomUUID().replace(/-/g, '').slice(0, 12)}`;
}

export function nowIso(): string {
  return new Date().toISOString();
}
