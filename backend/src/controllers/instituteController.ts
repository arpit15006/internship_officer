import type { Request, Response } from 'express';
import { aggregateCollection } from '../utils/compatibility';
import { ok } from '../utils/http';

/**
 * GET /api/institutes — read-only list of the Admin-owned `institutes` master
 * data (39 institutes → academic departments). Drives the advertisement
 * email-audience targeting tree. Email aliases are NOT exposed.
 */
export async function list(_req: Request, res: Response) {
  const rows = await aggregateCollection('institutes');
  const data = rows
    .filter((i) => i && i.code)
    .map((i) => ({
      code: String(i.code),
      departments: (Array.isArray(i.departments) ? i.departments : [])
        .map((d: { name?: unknown }) => String(d?.name ?? '').trim())
        .filter(Boolean)
        .sort(),
    }))
    .sort((a, b) => a.code.localeCompare(b.code));
  return ok(res, data);
}
