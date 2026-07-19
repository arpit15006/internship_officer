import type { Request, Response } from 'express';
import { aggregateCollection } from '../utils/compatibility';
import { ok } from '../utils/http';

/**
 * GET /api/departments — read-only list of the Admin-owned `departments`
 * collection (active only). Used to populate the advertisement department
 * dropdown so it reflects the real departments, not a hard-coded enum.
 */
export async function list(_req: Request, res: Response) {
  const rows = await aggregateCollection('departments');
  const data = rows
    .filter((d) => !d.isDeleted && (d.status ?? 'active') === 'active')
    .map((d) => ({
      id: String(d.id ?? d._id ?? ''),
      name: String(d.name ?? '').trim(),
      code: String(d.code ?? '').trim(),
    }))
    .filter((d) => d.name)
    .sort((a, b) => a.name.localeCompare(b.name));
  return ok(res, data);
}
