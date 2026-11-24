"use client";

import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import type {
  Advertisement,
  AdvertisementQuery,
  CreateAdvertisementInput,
  UpdateAdvertisementInput,
} from "@icmp/shared";
import { api, getAllPages } from "@/lib/api";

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

/** Every advertisement matching the filters, in one list (no pages). */
export function useAdvertisements(query: Partial<AdvertisementQuery>) {
  return useQuery({
    queryKey: [KEY, query],
    queryFn: () => getAllPages<Advertisement>("/advertisements", query),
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
