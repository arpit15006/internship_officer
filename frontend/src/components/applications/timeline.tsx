import type { TimelineEntry } from "@icmp/shared";
import { fmtDateTime } from "@/lib/format";
import { cn } from "@/lib/utils";

const DOT: Record<string, string> = {
  applied: "bg-info",
  shortlisted: "bg-info",
  rejected: "bg-destructive",
  round1: "bg-success",
};

/**
 * Entries written before Round 1 / Round 2 naming said "Selected For Training"
 * and "Interview Completed. Decision: …"; show them with today's wording.
 */
function display(e: TimelineEntry): { title: string; description: string } {
  if (e.type === "selected_for_training") {
    return { title: "Selected for Round 2", description: "Round 1 Complete." };
  }
  return { title: e.title, description: e.description };
}

export function Timeline({ entries }: { entries: TimelineEntry[] }) {
  if (!entries.length) {
    return <p className="text-sm text-muted-foreground">No timeline events yet.</p>;
  }
  const sorted = [...entries].sort((a, b) => (a.at < b.at ? 1 : -1));

  return (
    <ol className="space-y-0">
      {sorted.map((e, i) => {
        const isLast = i === sorted.length - 1;
        const { title, description } = display(e);
        return (
          <li key={`${e.id || 'tl'}_${i}`} className="flex gap-3">
            {/* Dot + connecting line column */}
            <div className="flex flex-col items-center">
              <span
                className={cn(
                  "mt-1.5 h-2.5 w-2.5 shrink-0 rounded-full",
                  DOT[e.type] ?? "bg-muted-foreground",
                )}
                aria-hidden="true"
              />
              {!isLast ? (
                <span className="w-px flex-1 bg-border" aria-hidden="true" />
              ) : null}
            </div>

            {/* Content */}
            <div className={cn("min-w-0 flex-1", !isLast && "pb-5")}>
              <p className="text-sm font-medium text-foreground">{title}</p>
              <p className="text-sm text-muted-foreground">{description}</p>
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
