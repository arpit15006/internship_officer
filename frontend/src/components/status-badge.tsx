import { cn } from "@/lib/utils";
import type { AdvertisementStatus, ApplicationStatus } from "@icmp/shared";

type Status = AdvertisementStatus | ApplicationStatus;

const STYLES: Record<string, string> = {
  // Advertisement
  Draft: "bg-slate-100 text-slate-700 ring-slate-200",
  Published: "bg-emerald-50 text-emerald-700 ring-emerald-200",
  Closed: "bg-amber-50 text-amber-700 ring-amber-200",
  Archived: "bg-slate-100 text-slate-500 ring-slate-200",
  // Application
  Pending: "bg-slate-100 text-slate-700 ring-slate-200",
  "Under Review": "bg-sky-50 text-sky-700 ring-sky-200",
  Shortlisted: "bg-indigo-50 text-indigo-700 ring-indigo-200",
  Rejected: "bg-red-50 text-red-700 ring-red-200",
  Round1Completed: "bg-emerald-50 text-emerald-700 ring-emerald-200",
};

const LABELS: Record<string, string> = {
  Round1Completed: "Round 1 Completed",
};

export function StatusBadge({ status, className }: { status: Status; className?: string }) {
  return (
    <span
      className={cn(
        "inline-flex items-center rounded-full px-2.5 py-0.5 text-xs font-medium ring-1 ring-inset",
        STYLES[status] ?? "bg-slate-100 text-slate-700 ring-slate-200",
        className,
      )}
    >
      {LABELS[status] ?? status}
    </span>
  );
}
