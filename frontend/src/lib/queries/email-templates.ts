"use client";

import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import type { EditableEmailTemplate, EmailTemplatePreview, SaveEmailTemplateInput } from "@icmp/shared";
import { api } from "@/lib/api";

const KEY = ["email-templates"];

/** Every mail this portal sends, with the text it currently uses. */
export function useEmailTemplates() {
  return useQuery({
    queryKey: KEY,
    queryFn: () => api.get<EditableEmailTemplate[]>("/emails/templates"),
  });
}

export function useSaveEmailTemplate() {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: ({ key, input }: { key: string; input: SaveEmailTemplateInput }) =>
      api.put<EditableEmailTemplate>(`/emails/templates/${key}`, input),
    onSuccess: () => qc.invalidateQueries({ queryKey: KEY }),
  });
}

export function useResetEmailTemplate() {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: (key: string) => api.delete<EditableEmailTemplate>(`/emails/templates/${key}`),
    onSuccess: () => qc.invalidateQueries({ queryKey: KEY }),
  });
}

/** Render unsaved text with sample values. Nothing is sent. */
export function previewEmailTemplate(key: string, input: SaveEmailTemplateInput) {
  return api.post<EmailTemplatePreview>(`/emails/templates/${key}/preview`, input);
}
