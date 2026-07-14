import DOMPurify from 'isomorphic-dompurify';

/** Strip ALL HTML — used for rich-text fields before persisting (XSS defense). */
export function sanitizeText(value: unknown): string {
  if (typeof value !== 'string') return '';
  return DOMPurify.sanitize(value, { ALLOWED_TAGS: [], ALLOWED_ATTR: [] }).trim();
}

/** Recursively sanitize string fields of a plain object (shallow-ish, depth-limited). */
export function sanitizeObject<T extends Record<string, unknown>>(
  obj: T,
  fields: (keyof T)[],
): T {
  const out = { ...obj };
  for (const f of fields) {
    if (typeof out[f] === 'string') {
      out[f] = sanitizeText(out[f]) as T[keyof T];
    }
  }
  return out;
}
