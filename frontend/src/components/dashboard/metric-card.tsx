import type { LucideIcon } from "lucide-react";
import { Card } from "@/components/ui/card";
import { Skeleton } from "@/components/ui/skeleton";
import { cn } from "@/lib/utils";

export function MetricCard({
  label,
  value,
  icon: Icon,
  tone = "default",
  loading,
}: {
  label: string;
  value: number | string;
  icon: LucideIcon;
  tone?: "default" | "indigo" | "emerald" | "amber" | "red" | "sky";
  loading?: boolean;
}) {
  const tones: Record<string, string> = {
    default: "bg-muted text-muted-foreground",
    indigo: "bg-info/10 text-info",
    emerald: "bg-success/10 text-success",
    amber: "bg-warning/10 text-warning",
    red: "bg-destructive/10 text-destructive",
    sky: "bg-info/10 text-info",
  };

  return (
    <Card className="flex flex-row items-center justify-between gap-4 p-5">
      <div className="space-y-1">
        <p className="text-sm font-medium text-muted-foreground">{label}</p>
        {loading ? (
          <Skeleton className="h-8 w-16" />
        ) : (
          <p className="text-2xl font-semibold tracking-tight text-foreground tabular-nums">
            {value}
          </p>
        )}
      </div>
      <div className={cn("flex h-11 w-11 items-center justify-center rounded-[var(--radius)]", tones[tone])}>
        <Icon className="h-5 w-5" aria-hidden="true" />
      </div>
    </Card>
  );
}
