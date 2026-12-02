"use client";

import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import type {
  Application,
  ApplicationQuery,
  AuditLog,
  Paginated,
  RejectInput,
  RoundCompleteInput,
  ShortlistInput,
  InterviewCompleteInput,
  ReadyToJoinInput,
} from "@icmp/shared";
import { api, getAllPages, qs } from "@/lib/api";

const KEY = "applications";

type ApplicationDetail = Application & { auditHistory: AuditLog[]; otherApplications?: Application[] };

export function useApplications(query: Partial<ApplicationQuery>) {
  return useQuery({
    queryKey: [KEY, query],
    queryFn: () => api.get<Paginated<Application>>(`/applications${qs(query)}`),
  });
}

/** Every application matching the filters, in one list (no pages). */
export function useAllApplications(query: Partial<ApplicationQuery>) {
  return useQuery({
    queryKey: [KEY, "all", query],
    queryFn: () => getAllPages<Application>("/applications", query),
  });
}

export function useApplication(id: string | undefined) {
  return useQuery({
    queryKey: [KEY, "detail", id],
    queryFn: () => api.get<ApplicationDetail>(`/applications/${id}`),
    enabled: !!id,
  });
}

function useInvalidate() {
  const qc = useQueryClient();
  return () => {
    qc.invalidateQueries({ queryKey: [KEY] });
    qc.invalidateQueries({ queryKey: ["dashboard"] });
    qc.invalidateQueries({ queryKey: ["notifications"] });
  };
}

export function useShortlist() {
  const invalidate = useInvalidate();
  return useMutation({
    mutationFn: ({ id, input }: { id: string; input: ShortlistInput }) =>
      api.post<Application>(`/applications/${id}/shortlist`, input),
    onSuccess: invalidate,
  });
}

export function useReject() {
  const invalidate = useInvalidate();
  return useMutation({
    mutationFn: ({ id, input }: { id: string; input: RejectInput }) =>
      api.post<Application>(`/applications/${id}/reject`, input),
    onSuccess: invalidate,
  });
}

/** Restore a rejected application to Shortlisted (no email is sent). */
export function useUndoReject() {
  const invalidate = useInvalidate();
  return useMutation({
    mutationFn: (id: string) => api.post<Application>(`/applications/${id}/undo-reject`, {}),
    onSuccess: invalidate,
  });
}

/** Restore several rejected / terminated applications to Shortlisted. */
export function useBulkUndoReject() {
  const invalidate = useInvalidate();
  return useMutation({
    mutationFn: (ids: string[]) => api.post<{ updated: number }>(`/applications/bulk-undo-reject`, { ids }),
    onSuccess: invalidate,
  });
}

export function useInterviewComplete() {
  const invalidate = useInvalidate();
  return useMutation({
    mutationFn: ({ id, input }: { id: string; input: InterviewCompleteInput }) =>
      api.post<Application>(`/applications/${id}/interview-complete`, input),
    onSuccess: invalidate,
  });
}

export function useReadyToJoin() {
  const invalidate = useInvalidate();
  return useMutation({
    mutationFn: ({ id, input }: { id: string; input: ReadyToJoinInput }) =>
      api.post<Application>(`/applications/${id}/ready-to-join`, input),
    onSuccess: invalidate,
  });
}

export function useMarkJoined() {
  const invalidate = useInvalidate();
  return useMutation({
    mutationFn: (id: string) => api.post<Application>(`/applications/${id}/mark-joined`),
    onSuccess: invalidate,
  });
}

export function useTerminate() {
  const invalidate = useInvalidate();
  return useMutation({
    mutationFn: ({ id, reason }: { id: string; reason: string }) =>
      api.post<Application>(`/applications/${id}/terminate`, { reason }),
    onSuccess: invalidate,
  });
}

export function useCompleteInternship() {
  const invalidate = useInvalidate();
  return useMutation({
    mutationFn: ({ id, remarks }: { id: string; remarks: string }) =>
      api.post<Application>(`/applications/${id}/complete-internship`, { remarks }),
    onSuccess: invalidate,
  });
}

export function useRoundComplete() {
  const invalidate = useInvalidate();
  return useMutation({
    mutationFn: ({ id, input }: { id: string; input: RoundCompleteInput }) =>
      api.post<Application>(`/applications/${id}/round-complete`, input),
    onSuccess: invalidate,
  });
}

export function useBulkShortlist() {
  const invalidate = useInvalidate();
  return useMutation({
    mutationFn: (ids: string[]) =>
      api.post<{ updated: number }>("/applications/bulk-shortlist", { ids }),
    onSuccess: invalidate,
  });
}

export function useBulkReject() {
  const invalidate = useInvalidate();
  return useMutation({
    mutationFn: ({ ids, input }: { ids: string[]; input: RejectInput }) =>
      api.post<{ updated: number }>("/applications/bulk-reject", { ids, ...input }),
    onSuccess: invalidate,
  });
}
