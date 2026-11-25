"use client";

import type { ApplicationStatus } from "@icmp/shared";
import { PageHeader } from "@/components/page-header";
import { ApplicationsTable } from "@/components/applications/applications-table";

const STATUSES: ApplicationStatus[] = ["Selected For Training", "Training In Progress", "Training Completed", "Ready To Join"];

export default function TrainingPage() {
  return (
    <>
      <PageHeader title="Training" description="Students in Round 2: selected, training in their department, training completed, and ready to join." />
      <ApplicationsTable layout="compact" statuses={STATUSES} extraColumns={["trainingStart", "status"]} />
    </>
  );
}
