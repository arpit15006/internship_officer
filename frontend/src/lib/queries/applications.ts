"use client";

import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import type {
  Application,
  ApplicationQuery,
  AuditLog,
  Paginated,
  RejectInput,
  RoundCompleteInput,
} from "@icmp/shared";
import { api, qs } from "@/lib/api";

const KEY = "applications";

type ApplicationDetail = Application & { auditHistory: AuditLog[] };

export function useApplications(query: Partial<ApplicationQuery>) {
  return useQuery({
    queryKey: [KEY, query],
    queryFn: () => api.get<Paginated<Application>>(`/applications${qs(query)}`),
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
    mutationFn: ({
      id,
      notifyStudent = false,
      forwardToCoordinator = false,
    }: {
      id: string;
      notifyStudent?: boolean;
      forwardToCoordinator?: boolean;
    }) =>
      api.post<Application>(`/applications/${id}/shortlist`, {
        notifyStudent,
        forwardToCoordinator,
      }),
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
