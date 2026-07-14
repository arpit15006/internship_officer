"use client";

import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import type {
  Advertisement,
  AdvertisementQuery,
  CreateAdvertisementInput,
  Paginated,
  UpdateAdvertisementInput,
} from "@icmp/shared";
import { api, qs } from "@/lib/api";

const KEY = "advertisements";

/** Invalidate every view an advertisement change affects (lists + dashboard). */
function useInvalidateAds() {
  const qc = useQueryClient();
  return () => {
    qc.invalidateQueries({ queryKey: [KEY] });
    qc.invalidateQueries({ queryKey: ["dashboard"] });
    qc.invalidateQueries({ queryKey: ["notifications"] });
  };
}

export function useAdvertisements(query: Partial<AdvertisementQuery>) {
  return useQuery({
    queryKey: [KEY, query],
    queryFn: () => api.get<Paginated<Advertisement>>(`/advertisements${qs(query)}`),
  });
}

export function useAdvertisement(id: string | undefined) {
  return useQuery({
    queryKey: [KEY, "detail", id],
    queryFn: () => api.get<Advertisement>(`/advertisements/${id}`),
    enabled: !!id,
  });
}

export function useCreateAdvertisement() {
  const invalidate = useInvalidateAds();
  return useMutation({
    mutationFn: (input: CreateAdvertisementInput) =>
      api.post<Advertisement>("/advertisements", input),
    onSuccess: invalidate,
  });
}

export function useUpdateAdvertisement(id: string) {
  const invalidate = useInvalidateAds();
  return useMutation({
    mutationFn: (input: UpdateAdvertisementInput) =>
      api.patch<Advertisement>(`/advertisements/${id}`, input),
    onSuccess: invalidate,
  });
}

export function useAdvertisementAction() {
  const invalidate = useInvalidateAds();
  return useMutation({
    mutationFn: ({ id, action }: { id: string; action: "close" | "archive" | "delete" }) =>
      action === "delete"
        ? api.delete(`/advertisements/${id}`)
        : api.post(`/advertisements/${id}/${action}`),
    onSuccess: invalidate,
  });
}
