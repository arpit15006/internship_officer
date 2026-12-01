"use client";

import type { ApplicationStatus } from "@icmp/shared";
import { PageHeader } from "@/components/page-header";
import { ApplicationsTable } from "@/components/applications/applications-table";

const STATUSES: ApplicationStatus[] = ["Ready To Join"];

export default function ReadyToJoinPage() {
  return (
    <>
      <PageHeader title="Ready to Join" description="Students who finished Round 2 and have their offer letter, waiting to join." />
      <ApplicationsTable layout="compact" statuses={STATUSES} extraColumns={["joiningDate", "reportingVenue"]} />
    </>
  );
}
