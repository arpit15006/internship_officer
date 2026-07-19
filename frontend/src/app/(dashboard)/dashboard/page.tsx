"use client";

import {
  FileText,
  Star,
  CheckCircle2,
  Calendar,
  UserCheck,
  Mail,
  Clock,
  Activity,
  ChevronRight,
} from "lucide-react";
import Link from "next/link";
import { PageHeader } from "@/components/page-header";
import { MetricCard } from "@/components/dashboard/metric-card";
import {
  ApplicationsPerAdChart,
  DepartmentChart,
  StatusChart,
} from "@/components/dashboard/charts";
import { Card } from "@/components/ui/card";
import { Skeleton } from "@/components/ui/skeleton";
import { Badge } from "@/components/ui/badge";
import { useDashboard } from "@/lib/queries/misc";
import { fmtDate, fmtDateTime } from "@/lib/format";

export default function DashboardPage() {
  const { data, isLoading } = useDashboard();
  const m = data?.metrics;
  const recent = data?.recentActivity ?? [];
  const todays = data?.todaysInterviews ?? [];
  const upcoming = data?.upcomingInterviews ?? [];

  return (
    <>
      <PageHeader
        title="Dashboard"
        description="Real-time metrics, scheduled interviews, training tracker, and analytics."
      />

      {/* Metric Cards Row */}
      <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-4">
        <MetricCard label="Applications" value={m?.applications ?? 0} icon={FileText} tone="sky" loading={isLoading} />
        <MetricCard label="Interview Scheduled" value={m?.interviewScheduled ?? 0} icon={Calendar} tone="indigo" loading={isLoading} />
        <MetricCard label="Selected For Training" value={m?.selectedForTraining ?? 0} icon={Star} tone="amber" loading={isLoading} />
        <MetricCard label="Training In Progress" value={m?.trainingInProgress ?? 0} icon={Clock} tone="sky" loading={isLoading} />
        <MetricCard label="Training Completed" value={m?.trainingCompleted ?? 0} icon={CheckCircle2} tone="emerald" loading={isLoading} />
        <MetricCard label="Ready To Join" value={m?.readyToJoin ?? 0} icon={UserCheck} tone="emerald" loading={isLoading} />
        <MetricCard label="Offer Letters Sent" value={m?.offerLettersSent ?? 0} icon={Mail} tone="indigo" loading={isLoading} />
      </div>

      {/* Main Content Layout (Interviews + Activities) */}
      <div className="grid grid-cols-1 gap-4 lg:grid-cols-3">
        {/* Today & Upcoming Interviews */}
        <Card className="p-6 lg:col-span-2 space-y-4">
          <div className="flex items-center justify-between border-b border-border pb-3">
            <h2 className="text-sm font-semibold flex items-center gap-2">
              <Calendar className="h-4 w-4 text-info" /> Today & Upcoming Interviews
            </h2>
            <Badge variant="outline" className="text-xs">{todays.length} today</Badge>
          </div>
          {isLoading ? (
            <div className="space-y-2"><Skeleton className="h-10 w-full" /><Skeleton className="h-10 w-full" /></div>
          ) : upcoming.length === 0 ? (
            <p className="text-sm text-muted-foreground py-4 text-center">No interviews scheduled.</p>
          ) : (
            <div className="divide-y divide-border">
              {upcoming.slice(0, 5).map((app) => (
                <div key={app.id} className="py-3 first:pt-0 last:pb-0 flex items-center justify-between hover:bg-muted/30 px-2 rounded transition-colors">
                  <div className="space-y-0.5">
                    <Link href={`/applications/${app.id}`} className="text-sm font-medium text-info hover:underline">
                      {app.studentName}
                    </Link>
                    <p className="text-xs text-muted-foreground">
                      {app.enrollmentNumber} · {app.department}
                    </p>
                    <p className="text-xs text-foreground/80 font-medium mt-1">
                      {app.advertisementTitle}
                    </p>
                  </div>
                  <div className="text-right text-xs space-y-1">
                    <p className="font-semibold text-foreground bg-secondary px-2 py-0.5 rounded border border-border">
                      {fmtDate(app.interviewDetails?.date ?? "")}
                    </p>
                    <p className="text-muted-foreground">{app.interviewDetails?.time}</p>
                    <p className="text-muted-foreground/80 max-w-[120px] truncate">{app.interviewDetails?.venue}</p>
                  </div>
                </div>
              ))}
            </div>
          )}
        </Card>

        {/* Recent Activity Feed */}
        <Card className="p-6 space-y-4">
          <div className="flex items-center justify-between border-b border-border pb-3">
            <h2 className="text-sm font-semibold flex items-center gap-2">
              <Activity className="h-4 w-4 text-emerald-500" /> Recent Activity
            </h2>
          </div>
          {isLoading ? (
            <div className="space-y-2"><Skeleton className="h-8 w-full" /><Skeleton className="h-8 w-full" /></div>
          ) : recent.length === 0 ? (
            <p className="text-sm text-muted-foreground py-4 text-center">No recent activity.</p>
          ) : (
            <div className="space-y-3">
              {recent.slice(0, 6).map((log, i) => (
                <div key={log.id ?? `${log.entity}-${log.timestamp}-${i}`} className="text-xs space-y-0.5 border-b border-border/50 pb-2 last:border-0 last:pb-0">
                  <div className="flex items-center justify-between">
                    <span className="font-medium text-foreground uppercase tracking-wider text-[10px] bg-muted px-1.5 py-0.5 rounded border">
                      {log.action.replaceAll("_", " ")}
                    </span>
                    <span className="text-[10px] text-muted-foreground">{fmtDateTime(log.timestamp)}</span>
                  </div>
                  <p className="text-foreground/80">
                    <span className="font-medium text-foreground">{log.userName}</span> updated {log.entity}
                  </p>
                </div>
              ))}
            </div>
          )}
        </Card>
      </div>

      {/* Charts section */}
      {isLoading || !data ? (
        <div className="grid grid-cols-1 gap-4 lg:grid-cols-2">
          <Card className="p-5"><Skeleton className="h-64 w-full" /></Card>
          <Card className="p-5"><Skeleton className="h-64 w-full" /></Card>
        </div>
      ) : (
        <div className="space-y-4">
          <div className="grid grid-cols-1 gap-4 lg:grid-cols-2">
            <ApplicationsPerAdChart data={data.charts.applicationsPerAdvertisement} />
            <DepartmentChart data={data.charts.departmentDistribution} />
          </div>
          <StatusChart data={data.charts.statusDistribution} />
        </div>
      )}
    </>
  );
}
