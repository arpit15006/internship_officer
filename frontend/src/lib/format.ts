import { format, formatDistanceToNow, parseISO } from "date-fns";

export function fmtDate(iso?: string | null): string {
  if (!iso) return "—";
  try {
    return format(parseISO(iso), "dd MMM yyyy");
  } catch {
    return "—";
  }
}

export function fmtDateTime(iso?: string | null): string {
  if (!iso) return "—";
  try {
    return format(parseISO(iso), "dd MMM yyyy, HH:mm");
  } catch {
    return "—";
  }
}

export function fmtRelative(iso?: string | null): string {
  if (!iso) return "—";
  try {
    return formatDistanceToNow(parseISO(iso), { addSuffix: true });
  } catch {
    return "—";
  }
}

export function initials(name: string): string {
  return name
    .split(" ")
    .map((p) => p[0])
    .filter(Boolean)
    .slice(0, 2)
    .join("")
    .toUpperCase();
}

const DEPT_STOP_WORDS = new Set(["and", "of", "the", "for", "in", "&"]);
/** Where plain initials read badly, the short form people actually use. */
const DEPT_SHORT_OVERRIDES: Record<string, string> = {
  "artificial intelligence and data science": "AI&DS",
  "artificial intelligence and machine learning": "AI&ML",
};

/** Initials of one name segment: "Hotel Management and Catering Technology" → "HMCT". */
function deptInitials(segment: string): string {
  const seg = segment.trim();
  const words = seg
    .replace(/[()]/g, " ")
    .split(/\s+/)
    .filter((w) => /[a-z0-9]/i.test(w) && !DEPT_STOP_WORDS.has(w.toLowerCase()));
  // "HR DEPARTMENT" reads better as "HR" than "HD".
  const meaningful = words.filter((w) => !/^(department|dept\.?)$/i.test(w));
  const use = meaningful.length ? meaningful : words;
  if (use.length <= 1) return use[0] ?? seg;
  // In a mixed-case name an existing acronym stays whole ("MBA in Finance" → "MBAF").
  const mixedCase = seg !== seg.toUpperCase();
  return use.map((w) => (mixedCase && /^[A-Z0-9]{2,5}$/.test(w) ? w : w[0].toUpperCase())).join("");
}

/**
 * Short form of a department name for narrow table columns; show the full
 * name as a tooltip alongside it. Short names (≤ 12 characters) stay as they
 * are; "PARUL INSTITUTE OF ENGINEERING & TECHNOLOGY-CSE-CYBER" → "PIET-CSE-CYBER".
 */
export function shortDept(name?: string | null): string {
  const full = (name ?? "").trim();
  if (full.length <= 12) return full;
  const override = DEPT_SHORT_OVERRIDES[full.toLowerCase()];
  if (override) return override;
  // A name that carries its own acronym uses it: "CAREER DEVELOPMENT CELL (CDC)" → "CDC".
  const own = full.match(/\(([A-Z0-9&]{2,10})\)\s*$/);
  if (own) return own[1];
  return full
    .split("-")
    .map((part, i) => (i === 0 ? deptInitials(part) : part.trim()))
    .join("-");
}
