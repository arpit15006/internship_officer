"use client";

import type { ApplicationStatus } from "@icmp/shared";
import { PageHeader } from "@/components/page-header";
import { ApplicationsTable } from "@/components/applications/applications-table";

const STATUSES: ApplicationStatus[] = ["Rejected", "Rejected by Department", "Terminated"];

export default function RejectionPage() {
  return (
    <>
      <PageHeader title="Rejection" description="Applications rejected by the Internship Cell or the department, and terminated internships." />
      <ApplicationsTable layout="compact" statuses={STATUSES} extraColumns={["rejectedDate", "status", "rejectedBy"]} />
    </>
  );
}
