"use client";

import { Suspense } from "react";
import { useSearchParams } from "next/navigation";
import { PageHeader } from "@/components/page-header";
import { ApplicationsTable } from "@/components/applications/applications-table";
import { Skeleton } from "@/components/ui/skeleton";

function ApplicationsContent() {
  const sp = useSearchParams();
  const advertisementId = sp.get("advertisementId") ?? undefined;
  return <ApplicationsTable layout="applications" fixed={advertisementId ? { advertisementId } : undefined} />;
}

export default function ApplicationsPage() {
  return (
    <>
      <PageHeader
        title="Applications"
        description="Every application, at whatever stage it is. Shortlisted, Training, Joined and Rejection list each stage on its own."
      />
      <Suspense fallback={<Skeleton className="h-96 w-full" />}>
        <ApplicationsContent />
      </Suspense>
    </>
  );
}
