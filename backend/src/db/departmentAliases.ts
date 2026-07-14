/**
 * Canonical department names for the shared Parul Internship database.
 * Sibling apps use a mix of short ("Internship", "TEC") and long ("Internship
 * Cell", "TEC Cell") forms; we canonicalize to the LONG form so filters and
 * displays line up across all portals.
 */
export const DEPARTMENT_CANONICAL: Record<string, string> = {
  Internship: 'Internship Cell',
  'Internship Cell': 'Internship Cell',
  TEC: 'TEC Cell',
  'TEC Cell': 'TEC Cell',
  CDC: 'CDC Cell',
  'CDC Cell': 'CDC Cell',
  SWC: 'SWC Cell',
  'SWC Cell': 'SWC Cell',
};

export function canonicalDept(value: unknown): string {
  if (typeof value !== 'string' || !value) return '';
  return DEPARTMENT_CANONICAL[value] ?? value;
}
