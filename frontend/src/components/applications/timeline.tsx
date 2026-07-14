import type { TimelineEntry } from "@icmp/shared";
import { fmtDateTime } from "@/lib/format";
import { cn } from "@/lib/utils";

const DOT: Record<string, string> = {
  applied: "bg-sky-500",
  shortlisted: "bg-indigo-500",
  rejected: "bg-red-500",
  round1: "bg-emerald-500",
};

export function Timeline({ entries }: { entries: TimelineEntry[] }) {
  if (!entries.length) {
    return <p className="text-sm text-muted-foreground">No timeline events yet.</p>;
  }
  const sorted = [...entries].sort((a, b) => (a.at < b.at ? 1 : -1));

  return (
    <ol className="space-y-0">
      {sorted.map((e, i) => {
        const isLast = i === sorted.length - 1;
        return (
          <li key={`${e.id || 'tl'}_${i}`} className="flex gap-3">
            {/* Dot + connecting line column */}
            <div className="flex flex-col items-center">
              <span
                className={cn(
                  "mt-1.5 h-2.5 w-2.5 shrink-0 rounded-full",
                  DOT[e.type] ?? "bg-slate-400",
                )}
                aria-hidden="true"
              />
              {!isLast ? (
                <span className="w-px flex-1 bg-border" aria-hidden="true" />
              ) : null}
            </div>

            {/* Content */}
            <div className={cn("min-w-0 flex-1", !isLast && "pb-5")}>
              <p className="text-sm font-medium text-foreground">{e.title}</p>
              <p className="text-sm text-muted-foreground">{e.description}</p>
              <p className="mt-0.5 text-xs text-muted-foreground/70">
                {fmtDateTime(e.at)}
              </p>
            </div>
          </li>
        );
      })}
    </ol>
  );
}
