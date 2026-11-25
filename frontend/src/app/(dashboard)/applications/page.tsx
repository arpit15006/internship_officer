"use client";

import { Suspense } from "react";
import { useSearchParams } from "next/navigation";
import { PageHeader } from "@/components/page-header";
import { ApplicationsTable } from "@/components/applications/applications-table";
import { Skeleton } from "@/components/ui/skeleton";

function ApplicationsContent() {
  const sp = useSearchParams();
  const advertisementId = sp.get("advertisementId") ?? undefined;
  return <ApplicationsTable layout="applications" statuses={["Applied"]} fixed={advertisementId ? { advertisementId } : undefined} />;
}

export default function ApplicationsPage() {
  return (
    <>
      <PageHeader
        title="Applications"
        description="New applications waiting for review. Shortlisted, training, joined and rejected students move to their own pages."
      />
      <Suspense fallback={<Skeleton className="h-96 w-full" />}>
        <ApplicationsContent />
      </Suspense>
    </>
  );
}
