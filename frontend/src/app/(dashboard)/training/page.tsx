"use client";

import type { ApplicationStatus } from "@icmp/shared";
import { PageHeader } from "@/components/page-header";
import { ApplicationsTable } from "@/components/applications/applications-table";

// Ready To Join has its own page.
const STATUSES: ApplicationStatus[] = ["Selected For Training", "Training In Progress", "Training Completed"];

export default function TrainingPage() {
  return (
    <>
      <PageHeader title="Training" description="Students in Round 2: selected, training in their department, and training completed." />
      <ApplicationsTable layout="compact" statuses={STATUSES} extraColumns={["trainingStart", "status"]} />
    </>
  );
}
