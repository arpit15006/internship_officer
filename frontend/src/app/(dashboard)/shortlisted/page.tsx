"use client";

import { PageHeader } from "@/components/page-header";
import { ApplicationsTable } from "@/components/applications/applications-table";

export default function ShortlistedPage() {
  return (
    <>
      <PageHeader
        title="Shortlisted"
        description="Shortlisted candidates. Use bulk actions to progress or send emails."
      />
      <ApplicationsTable layout="compact" fixed={{ status: "Interview Scheduled" }} extraColumns={["interviewDate"]} hidePostDept />
    </>
  );
}
