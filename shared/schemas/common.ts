import { z } from 'zod';
import { PAGINATION } from '../constants';

/**
 * Shared field helpers used across schemas.
 */

// Rejects any string containing HTML-ish tags, then trims.
export const noHtmlString = (max = 5000) =>
  z
    .string()
    .trim()
    .max(max)
    .refine((v: string) => !/<[^>]*>/.test(v), {
      message: 'HTML tags are not allowed',
    });

export const requiredText = (label: string, min = 1, max = 200) =>
  noHtmlString(max).pipe(
    z.string().min(min, `${label} is required`).max(max),
  );

// Long-form rich text fields — HTML tags stripped server-side by DOMPurify,
// but we still forbid raw tags in the submitted payload for defense in depth.
export const longText = (max = 10000) => noHtmlString(max);

// String-id (mock uses `adv_001`; Mongo will use 24-char hex). Accept both shapes.
export const idSchema = z
  .string()
  .trim()
  .min(1, 'Invalid id')
  .max(64)
  .regex(/^[a-zA-Z0-9_-]+$/, 'Invalid id');

// Future ISO date (used for interview date / deadline validation).
export const futureDate = (label: string) =>
  z
    .string()
    .trim()
    .refine((v: string) => /^\d{4}-\d{2}-\d{2}/.test(v) && !Number.isNaN(new Date(v).getTime()), {
      message: 'Invalid date',
    })
    .refine((v: string) => new Date(v).getTime() > Date.now(), {
      message: `${label} must be in the future`,
    });

// Accepts a full ISO datetime or a plain YYYY-MM-DD date string.
export const isoDate = z
  .string()
  .trim()
  .refine(
    (v: string) =>
      /^\d{4}-\d{2}-\d{2}/.test(v) && !Number.isNaN(new Date(v).getTime()),
    { message: 'Invalid date' },
  );

// Time string HH:mm (24h)
export const timeString = z
  .string()
  .regex(/^([01]\d|2[0-3]):[0-5]\d$/, 'Time must be in HH:mm format');

// Pagination query — coerces strings from querystrings.
export const paginationQuery = z.object({
  page: z.coerce.number().int().min(1).default(PAGINATION.DEFAULT_PAGE),
  limit: z.coerce
    .number()
    .int()
    .min(1)
    .max(PAGINATION.MAX_LIMIT)
    .default(PAGINATION.DEFAULT_LIMIT),
  sortBy: z.string().trim().max(50).optional(),
  sortDir: z.enum(['asc', 'desc']).default('desc'),
});

export type PaginationQuery = z.infer<typeof paginationQuery>;

// Standard API envelope helpers (types live in ../types).
export const paramsWithId = z.object({ id: idSchema });
