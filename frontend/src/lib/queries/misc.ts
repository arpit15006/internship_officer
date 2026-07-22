"use client";

import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import type {
  DashboardResponse,
  EmailLog,
  EmailLogQuery,
  Notification,
  Paginated,
  SendEmailInput,
} from "@icmp/shared";
import { api, qs } from "@/lib/api";

// --- Dashboard ---------------------------------------------------------------
export function useDashboard() {
  return useQuery({
    queryKey: ["dashboard"],
    queryFn: () => api.get<DashboardResponse>("/dashboard"),
  });
}

// --- Emails ------------------------------------------------------------------
interface EmailPreview {
  preview: true;
  subject: string;
  html: string;
  text: string;
  recipient: string;
}
interface EmailSent {
  preview: false;
  log: EmailLog;
}
export type SendEmailResult = EmailPreview | EmailSent;

export function useEmailLogs(query: Partial<EmailLogQuery>) {
  return useQuery({
    queryKey: ["emails", query],
    queryFn: () => api.get<Paginated<EmailLog>>(`/emails/logs${qs(query)}`),
  });
}

export function useSendEmail() {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: (input: SendEmailInput) => api.post<SendEmailResult>("/emails/send", input),
    onSuccess: (res) => {
      if (!res.preview) {
        qc.invalidateQueries({ queryKey: ["emails"] });
        qc.invalidateQueries({ queryKey: ["notifications"] });
      }
    },
  });
}

// --- Notifications -----------------------------------------------------------
type NotificationList = Paginated<Notification> & { unreadCount: number };

export function useNotifications() {
  return useQuery({
    queryKey: ["notifications"],
    queryFn: () => api.get<NotificationList>("/notifications?limit=15"),
    refetchInterval: 30_000,
  });
}

export function useMarkNotificationRead() {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: (id: string) => api.patch(`/notifications/${id}/read`),
    onSuccess: () => qc.invalidateQueries({ queryKey: ["notifications"] }),
  });
}

export function useMarkAllNotificationsRead() {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: () => api.patch("/notifications/read-all"),
    onSuccess: () => qc.invalidateQueries({ queryKey: ["notifications"] }),
  });
}

// --- Departments (read-only, Admin-owned) ------------------------------------
export interface DepartmentOption {
  id: string;
  name: string;
  code: string;
}
export function useDepartments() {
  return useQuery({
    queryKey: ["departments"],
    queryFn: () => api.get<DepartmentOption[]>("/departments"),
    staleTime: 5 * 60_000,
  });
}

// --- Institutes (read-only, Admin-owned master data) --------------------------
export interface InstituteOption {
  code: string;
  departments: string[];
}
export function useInstitutes() {
  return useQuery({
    queryKey: ["institutes"],
    queryFn: () => api.get<InstituteOption[]>("/institutes"),
    staleTime: 5 * 60_000,
  });
}
