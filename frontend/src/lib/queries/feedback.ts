"use client";

import { useMutation, useQuery } from "@tanstack/react-query";
import type { CoordinatorFeedbackInput, StudentFeedbackInput } from "@icmp/shared";
import { api, qs } from "@/lib/api";

export interface CoordinatorRecipient {
  department: string;
  email: string | null;
  coordinatorName: string | null;
  assigned: boolean;
}

export interface InterningStudent {
  id: string;
  studentName: string;
  enrollmentNumber: string;
  email: string;
  gender: string | null;
  advertisementTitle: string;
  department: string;
  postDepartment: string | null;
  assignedDepartment: string | null;
  status: string;
}

export function useInterningStudents() {
  return useQuery({
    queryKey: ["feedback", "interning"],
    queryFn: () => api.get<InterningStudent[]>("/feedback/interning-students"),
  });
}

export function useCoordinatorRecipients(departments: string[]) {
  return useQuery({
    queryKey: ["feedback", "recipients", [...departments].sort()],
    queryFn: () =>
      api.get<CoordinatorRecipient[]>(
        `/feedback/coordinator-recipients${qs({ departments: departments.join(",") })}`,
      ),
    enabled: departments.length > 0,
  });
}

export interface CoordinatorSendResult {
  sent: number;
  recipients: string[];
  unassignedDepartments: string[];
}
export function useSendCoordinatorFeedback() {
  return useMutation({
    mutationFn: (input: CoordinatorFeedbackInput) =>
      api.post<CoordinatorSendResult>("/feedback/coordinator", input),
  });
}

export function useSendStudentFeedback() {
  return useMutation({
    mutationFn: (input: StudentFeedbackInput) =>
      api.post<{ sent: number; skipped: number }>("/feedback/students", input),
  });
}
