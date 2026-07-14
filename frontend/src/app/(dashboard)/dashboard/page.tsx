"use client";

import {
  Megaphone,
  Radio,
  FileText,
  Star,
  XCircle,
  CheckCircle2,
} from "lucide-react";
import { PageHeader } from "@/components/page-header";
import { MetricCard } from "@/components/dashboard/metric-card";
import {
  ApplicationsPerAdChart,
  DepartmentChart,
  StatusChart,
} from "@/components/dashboard/charts";
import { Card } from "@/components/ui/card";
import { Skeleton } from "@/components/ui/skeleton";
import { useDashboard } from "@/lib/queries/misc";

export default function DashboardPage() {
  const { data, isLoading } = useDashboard();
  const m = data?.metrics;

  return (
    <>
      <PageHeader
        title="Dashboard"
        description="Overview of internship advertisements, applications, and selection progress."
      />

      <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-3">
        <MetricCard label="Total Advertisements" value={m?.totalAdvertisements ?? 0} icon={Megaphone} tone="indigo" loading={isLoading} />
        <MetricCard label="Active Advertisements" value={m?.activeAdvertisements ?? 0} icon={Radio} tone="emerald" loading={isLoading} />
        <MetricCard label="Applications Received" value={m?.applicationsReceived ?? 0} icon={FileText} tone="sky" loading={isLoading} />
        <MetricCard label="Shortlisted Students" value={m?.shortlistedStudents ?? 0} icon={Star} tone="indigo" loading={isLoading} />
        <MetricCard label="Rejected Students" value={m?.rejectedStudents ?? 0} icon={XCircle} tone="red" loading={isLoading} />
        <MetricCard label="Round 1 Completed" value={m?.round1Completed ?? 0} icon={CheckCircle2} tone="emerald" loading={isLoading} />
      </div>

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
