import { cn } from "@/lib/utils";
import { applicationStatusLabel, type AdvertisementStatus, type ApplicationStatus } from "@icmp/shared";

type Status = AdvertisementStatus | ApplicationStatus;

const STYLES: Record<string, string> = {
  // Advertisement
  Draft: "bg-muted text-muted-foreground ring-border",
  Published: "bg-success/10 text-success ring-success/20",
  Closed: "bg-warning/10 text-warning ring-warning/20",
  Archived: "bg-muted text-muted-foreground/80 ring-border",
  // Application
  Pending: "bg-muted text-muted-foreground ring-border",
  "Under Review": "bg-info/10 text-info ring-info/20",
  Shortlisted: "bg-info/10 text-info ring-info/20",
  Rejected: "bg-destructive/10 text-destructive ring-destructive/20",
  Round1Completed: "bg-success/10 text-success ring-success/20",
  Joined: "bg-success/10 text-success ring-success/20",
  Terminated: "bg-destructive/10 text-destructive ring-destructive/20",
  "Rejected by Department": "bg-destructive/10 text-destructive ring-destructive/20",
  "Internship Completed": "bg-success/10 text-success ring-success/20",
};

const LABELS: Record<string, string> = {
  Round1Completed: "Round 1 Completed",
};

export function StatusBadge({ status, className }: { status: Status; className?: string }) {
  return (
    <span
      className={cn(
        "inline-flex items-center rounded-full px-2.5 py-0.5 text-xs font-medium ring-1 ring-inset",
        STYLES[status] ?? "bg-muted text-muted-foreground ring-border",
        className,
      )}
    >
      {LABELS[status] ?? applicationStatusLabel(status)}
    </span>
  );
}
