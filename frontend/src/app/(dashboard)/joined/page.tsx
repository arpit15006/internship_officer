"use client";

import type { ApplicationStatus } from "@icmp/shared";
import { PageHeader } from "@/components/page-header";
import { ApplicationsTable } from "@/components/applications/applications-table";

const STATUSES: ApplicationStatus[] = ["Joined", "Internship Completed"];

export default function JoinedPage() {
  return (
    <>
      <PageHeader title="Joined" description="Students who have joined their internship, and those who have completed it." />
      <ApplicationsTable layout="compact" statuses={STATUSES} extraColumns={["joinedDate"]} />
    </>
  );
}
