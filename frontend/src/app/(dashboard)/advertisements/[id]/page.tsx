"use client";

import { use } from "react";
import Link from "next/link";
import { ArrowLeft, Pencil, Users } from "lucide-react";
import { PageHeader } from "@/components/page-header";
import { StatusBadge } from "@/components/status-badge";
import { Button } from "@/components/ui/button";
import { Card } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import { Skeleton } from "@/components/ui/skeleton";
import { useAdvertisement } from "@/lib/queries/advertisements";
import { fmtDate } from "@/lib/format";

function Row({ label, value }: { label: string; value: React.ReactNode }) {
  return (
    <div className="flex flex-col gap-0.5 py-2">
      <dt className="text-xs font-medium uppercase tracking-wide text-muted-foreground">{label}</dt>
      <dd className="text-sm text-foreground">{value || "—"}</dd>
    </div>
  );
}

export default function AdvertisementDetailPage({
  params,
}: {
  params: Promise<{ id: string }>;
}) {
  const { id } = use(params);
  const { data: ad, isLoading } = useAdvertisement(id);

  if (isLoading) {
    return <div className="space-y-4"><Skeleton className="h-10 w-64" /><Skeleton className="h-64 w-full" /></div>;
  }
  if (!ad) {
    return <p className="text-sm text-muted-foreground">Advertisement not found.</p>;
  }

  return (
    <>
      <Button asChild variant="ghost" size="sm" className="cursor-pointer -ml-2 w-fit">
        <Link href="/advertisements"><ArrowLeft className="h-4 w-4" /> Back</Link>
      </Button>

      <PageHeader
        title={ad.title}
        description={`Created ${fmtDate(ad.createdAt)} by ${ad.createdByName}`}
        actions={
          <div className="flex items-center gap-2">
            <Button asChild variant="outline" className="cursor-pointer">
              <Link href={`/applications?advertisementId=${ad.id}`}>
                <Users className="h-4 w-4" /> {ad.applicationsCount} Applications
              </Link>
            </Button>
            <Button asChild className="cursor-pointer">
              <Link href={`/advertisements/${ad.id}/edit`}><Pencil className="h-4 w-4" /> Edit</Link>
            </Button>
          </div>
        }
      />

      <div className="flex items-center gap-3">
        <StatusBadge status={ad.status} />
      </div>

      {/* Placement departments — chips wrap cleanly instead of one long line */}
      <section aria-label="Placement departments" className="flex flex-col gap-2">
        <h2 className="text-xs font-medium uppercase tracking-wide text-muted-foreground">
          Placement Departments
          <span className="ml-1.5 rounded-full bg-muted px-1.5 py-0.5 text-[10px] font-semibold text-foreground tabular-nums">
            {(ad.placementDepartments?.length ? ad.placementDepartments : [ad.department]).length}
          </span>
        </h2>
        <ul className="flex flex-wrap gap-1.5" role="list">
          {(ad.placementDepartments?.length ? ad.placementDepartments : [ad.department]).map((d) => (
            <li key={d}>
              <Badge variant="secondary" className="max-w-full whitespace-normal break-words text-xs font-normal">
                {d}
              </Badge>
            </li>
          ))}
        </ul>
      </section>

      <div className="grid grid-cols-1 gap-4 lg:grid-cols-3">
        <Card className="space-y-1 p-6 lg:col-span-2">
          <h2 className="mb-2 text-sm font-semibold">Overview</h2>
          <Row label="Description" value={ad.description} />
          <Row label="Responsibilities" value={ad.responsibilities} />
          <Row label="Eligibility Criteria" value={ad.eligibilityCriteria} />
          <Row
            label="Required Skills"
            value={
              ad.requiredSkills.length ? (
                <div className="flex flex-wrap gap-1.5">
                  {ad.requiredSkills.map((s) => <Badge key={s} variant="secondary">{s}</Badge>)}
                </div>
              ) : null
            }
          />
        </Card>

        <Card className="space-y-1 p-6">
          <h2 className="mb-2 text-sm font-semibold">Details</h2>
          <Row label="Vacancy" value={ad.vacancy} />
          <Row label="Stipend" value={ad.stipend ? (ad.stipend.includes("₹") ? ad.stipend : `₹${ad.stipend}`) : ""} />
          <Row label="Duration" value={ad.duration} />
          <Row label="Interview" value={`${fmtDate(ad.interviewDate)} at ${ad.interviewTime}`} />
          <Row label="Venue" value={ad.venue} />
          <Row label="Application Deadline" value={fmtDate(ad.applicationDeadline)} />
        </Card>
      </div>
    </>
  );
}
