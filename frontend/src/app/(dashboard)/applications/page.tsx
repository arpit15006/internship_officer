"use client";

import { Suspense } from "react";
import { useSearchParams } from "next/navigation";
import { PageHeader } from "@/components/page-header";
import { ApplicationsTable } from "@/components/applications/applications-table";
import { Skeleton } from "@/components/ui/skeleton";

function ApplicationsContent() {
  const sp = useSearchParams();
  const advertisementId = sp.get("advertisementId") ?? undefined;
  return <ApplicationsTable applicationsLayout fixed={advertisementId ? { advertisementId } : undefined} />;
}

export default function ApplicationsPage() {
  return (
    <>
      <PageHeader
        title="Applications"
        description="Review, filter, shortlist, and reject student applications."
      />
      <Suspense fallback={<Skeleton className="h-96 w-full" />}>
        <ApplicationsContent />
      </Suspense>
    </>
  );
}
