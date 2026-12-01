import type { TimelineEntry } from "@icmp/shared";
import { fmtDateTime } from "@/lib/format";
import { cn } from "@/lib/utils";

const DOT: Record<string, string> = {
  applied: "bg-info",
  shortlisted: "bg-info",
  rejected: "bg-destructive",
  round1: "bg-success",
  selected_for_training: "bg-success",
  training_in_progress: "bg-info",
  training_completed: "bg-success",
  ready_to_join: "bg-info",
  joined: "bg-success",
  internship_completed: "bg-success",
  rejected_by_department: "bg-destructive",
  terminated: "bg-destructive",
};

/**
 * One name per step, the same on every application whatever wording the entry
 * was stored with (older entries say "Applied", "Selected For Training",
 * "Interview Completed. Decision: …"): Application Submitted → Interview
 * Scheduled → Round 1 Complete → Round 2 — Training Started → Round 2 —
 * Training Completed → Ready to Join → Joined → Internship Completed.
 */
const STEP_TITLES: Record<string, string> = {
  applied: "Application Submitted",
  interview_scheduled: "Interview Scheduled",
  selected_for_training: "Round 1 Complete",
  training_in_progress: "Round 2 — Training Started",
  training_completed: "Round 2 — Training Completed",
  ready_to_join: "Ready to Join (Offer Letter Issued)",
  joined: "Joined",
  internship_completed: "Internship Completed",
};
const STATUS_TO_TYPE: Record<string, string> = {
  Applied: "applied",
  "Interview Scheduled": "interview_scheduled",
  "Selected For Training": "selected_for_training",
  "Training In Progress": "training_in_progress",
  "Training Completed": "training_completed",
  "Ready To Join": "ready_to_join",
  Joined: "joined",
  "Internship Completed": "internship_completed",
};

function display(e: TimelineEntry, department?: string | null): { title: string; description: string } {
  const step = STEP_TITLES[e.type] ? e.type : STATUS_TO_TYPE[e.currentStatus ?? ""] ?? STATUS_TO_TYPE[e.title] ?? "";
  if (step === "selected_for_training") {
    return { title: STEP_TITLES[step], description: `Selected for Round 2${department ? ` in ${department}` : ""}.` };
  }
  if (step === "applied") return { title: STEP_TITLES[step], description: e.description || "Application submitted by student." };
  return { title: STEP_TITLES[step] ?? e.title, description: e.description };
}

export function Timeline({ entries, department }: { entries: TimelineEntry[]; department?: string | null }) {
  if (!entries.length) {
    return <p className="text-sm text-muted-foreground">No timeline events yet.</p>;
  }
  const sorted = [...entries].sort((a, b) => (a.at < b.at ? 1 : -1));

  return (
    <ol className="space-y-0">
      {sorted.map((e, i) => {
        const isLast = i === sorted.length - 1;
        const { title, description } = display(e, department);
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
