"use client";

import { Suspense, useEffect, useMemo, useState } from "react";
import { useSearchParams } from "next/navigation";
import {
  Eye,
  Send,
  ExternalLink,
  Loader2,
  Mail,
  Search,
  Star,
  CalendarCheck,
  CheckCircle2,
  XCircle,
  Check,
} from "lucide-react";
import { toast } from "sonner";
import {
  EMAIL_TEMPLATES,
  EMAIL_TEMPLATE_LABELS,
  type EmailTemplate,
} from "@icmp/shared";
import { PageHeader } from "@/components/page-header";
import { StatusBadge } from "@/components/status-badge";
import { EmptyState } from "@/components/empty-state";
import { Button } from "@/components/ui/button";
import {
  Pagination,
  PaginationContent,
  PaginationItem,
  PaginationNext,
  PaginationPrevious,
} from "@/components/ui/pagination";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Card } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import { Avatar, AvatarFallback } from "@/components/ui/avatar";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from "@/components/ui/table";
import { Skeleton } from "@/components/ui/skeleton";
import { cn } from "@/lib/utils";
import { useApplication, useApplications } from "@/lib/queries/applications";
import { useEmailLogs, useSendEmail } from "@/lib/queries/misc";
import { fmtDateTime, initials } from "@/lib/format";

// Only the manually-sendable templates get a card here — lifecycle templates
// (welcome, terminated, internship_completed, …) are sent by the backend
// automatically, so this is intentionally a Partial record.
const TEMPLATE_META: Partial<
  Record<EmailTemplate, { icon: typeof Star; description: string }>
> = {
  shortlist: { icon: Star, description: "Notify a candidate they've been shortlisted." },
  interview_call: { icon: CalendarCheck, description: "Invite a candidate to the interview." },
  rejection: { icon: XCircle, description: "Politely inform a candidate they weren't selected." },
  round_completion: { icon: CheckCircle2, description: "Confirm a candidate completed Round 1." },
  offer_letter: { icon: Mail, description: "Send formal offer letter with joining instructions." },
};

// ---------------------------------------------------------------------------
// Recipient picker — search applications by name / enrollment, pick one.
// ---------------------------------------------------------------------------
function RecipientPicker({
  value,
  onChange,
}: {
  value: string;
  onChange: (id: string) => void;
}) {
  const [open, setOpen] = useState(false);
  const [search, setSearch] = useState("");
  const { data, isFetching } = useApplications({ search: search || undefined, limit: 8 });
  const { data: selected } = useApplication(value || undefined);
  const results = data?.items ?? [];

  // Close the dropdown on outside interaction.
  useEffect(() => {
    if (!open) return;
    const close = () => setOpen(false);
    const t = setTimeout(() => document.addEventListener("click", close), 0);
    return () => {
      clearTimeout(t);
      document.removeEventListener("click", close);
    };
  }, [open]);

  return (
    <div className="space-y-2">
      <Label>Recipient</Label>

      {selected ? (
        <div className="flex items-center gap-3 rounded-[var(--radius)] border border-border bg-muted/40 p-3">
          <Avatar className="h-10 w-10">
            <AvatarFallback className="bg-primary text-sm text-primary-foreground">
              {initials(selected.studentName)}
            </AvatarFallback>
          </Avatar>
          <div className="min-w-0 flex-1">
            <p className="truncate text-sm font-medium text-foreground">{selected.studentName}</p>
            <p className="truncate text-xs text-muted-foreground">{selected.email}</p>
            <div className="mt-1 flex items-center gap-2">
              <StatusBadge status={selected.status} />
              <span className="text-xs text-muted-foreground">{selected.department}</span>
            </div>
          </div>
          <Button
            variant="ghost"
            size="sm"
            className="cursor-pointer"
            onClick={() => { onChange(""); setSearch(""); }}
          >
            Change
          </Button>
        </div>
      ) : (
        <div className="relative" onClick={(e) => e.stopPropagation()}>
          <Search className="absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-muted-foreground" />
          <Input
            placeholder="Search candidate by name or enrollment…"
            className="pl-9"
            value={search}
            onChange={(e) => { setSearch(e.target.value); setOpen(true); }}
            onFocus={() => setOpen(true)}
          />
          {open && (search || results.length > 0) ? (
            <div className="absolute z-20 mt-1 max-h-72 w-full overflow-y-auto rounded-[var(--radius)] border border-border bg-popover p-1 shadow-lg">
              {isFetching && results.length === 0 ? (
                <p className="px-3 py-6 text-center text-sm text-muted-foreground">Searching…</p>
              ) : results.length === 0 ? (
                <p className="px-3 py-6 text-center text-sm text-muted-foreground">No candidates found.</p>
              ) : (
                results.map((a) => (
                  <button
                    key={a.id}
                    onClick={() => { onChange(a.id); setOpen(false); }}
                    className="flex w-full cursor-pointer items-center gap-2.5 rounded-[var(--radius)] px-2 py-2 text-left transition-colors hover:bg-muted"
                  >
                    <Avatar className="h-7 w-7">
                      <AvatarFallback className="bg-muted text-[10px] text-muted-foreground">
                        {initials(a.studentName)}
                      </AvatarFallback>
                    </Avatar>
                    <div className="min-w-0 flex-1">
                      <p className="truncate text-sm font-medium text-foreground">{a.studentName}</p>
                      <p className="truncate text-xs text-muted-foreground">
                        {a.enrollmentNumber} · {a.department}
                      </p>
                    </div>
                    <StatusBadge status={a.status} />
                  </button>
                ))
              )}
            </div>
          ) : null}
        </div>
      )}
    </div>
  );
}

// ---------------------------------------------------------------------------
// Template picker — selectable cards.
// ---------------------------------------------------------------------------
function TemplatePicker({
  value,
  onChange,
}: {
  value: EmailTemplate;
  onChange: (t: EmailTemplate) => void;
}) {
  return (
    <div className="space-y-2.5">
      <Label className="text-[11px] font-bold uppercase tracking-wider text-muted-foreground">Select Template</Label>
      <div className="flex flex-col gap-2">
        {EMAIL_TEMPLATES.filter((t) => TEMPLATE_META[t]).map((t) => {
          const meta = TEMPLATE_META[t]!;
          const Icon = meta.icon;
          const active = t === value;
          return (
            <button
              key={t}
              type="button"
              onClick={() => onChange(t)}
              className={cn(
                "flex cursor-pointer items-center gap-3 rounded-[var(--radius)] border p-3 text-left transition-all duration-200 outline-none w-full",
                active
                  ? "border-primary bg-primary/5 ring-1 ring-primary shadow-xs"
                  : "border-border hover:bg-muted/50 hover:border-muted-foreground/30",
              )}
            >
              <div
                className={cn(
                  "flex h-8 w-8 shrink-0 items-center justify-center rounded-[var(--radius)] transition-colors",
                  active ? "bg-primary text-primary-foreground" : "bg-muted text-muted-foreground",
                )}
              >
                <Icon className="h-4 w-4" />
              </div>
              <div className="min-w-0 flex-1 space-y-0.5">
                <p className="text-xs font-semibold text-foreground">
                  {EMAIL_TEMPLATE_LABELS[t]}
                </p>
                <p className="text-[11px] text-muted-foreground leading-tight">{meta.description}</p>
              </div>
              <div className={cn(
                "flex h-4 w-4 shrink-0 items-center justify-center rounded-full border transition-all",
                active ? "border-primary" : "border-muted-foreground/30"
              )}>
                {active ? (
                  <div className="h-2 w-2 rounded-full bg-primary" />
                ) : null}
              </div>
            </button>
          );
        })}
      </div>
    </div>
  );
}

function Composer({ initialApplicationId }: { initialApplicationId: string }) {
  const [applicationId, setApplicationId] = useState(initialApplicationId);
  const [template, setTemplate] = useState<EmailTemplate>("shortlist");
  const [preview, setPreview] = useState<{ subject: string; html: string } | null>(null);
  const send = useSendEmail();

  const doPreview = () => {
    if (!applicationId) return toast.error("Select a recipient first");
    send.mutate(
      { applicationId, template, preview: true },
      {
        onSuccess: (res) => res.preview && setPreview({ subject: res.subject, html: res.html }),
        onError: (e) => toast.error(e instanceof Error ? e.message : "Preview failed"),
      },
    );
  };

  const doSend = () => {
    if (!applicationId) return toast.error("Select a recipient first");
    send.mutate(
      { applicationId, template, preview: false },
      {
        onSuccess: (res) => {
          if (!res.preview) {
            // Delivery can fail even though the request succeeded — report honestly.
            if (res.log.deliveryStatus === "failed") {
              toast.error("Email could not be delivered", {
                description: res.log.error ?? "The mail server rejected the message. It is recorded in Email Logs.",
              });
              return;
            }
            toast.success("Email sent", {
              description: res.log.previewUrl ? "Open the preview to view it." : undefined,
              action: res.log.previewUrl
                ? { label: "Open", onClick: () => window.open(res.log.previewUrl!, "_blank") }
                : undefined,
            });
          }
        },
        onError: (e) => toast.error(e instanceof Error ? e.message : "Send failed"),
      },
    );
  };

  // Clear stale preview when inputs change.
  useEffect(() => setPreview(null), [applicationId, template]);

  return (
    <div className="grid grid-cols-1 items-stretch gap-4 lg:grid-cols-5">
      <Card className="flex flex-col gap-5 p-6 lg:col-span-2">
        <RecipientPicker value={applicationId} onChange={setApplicationId} />
        <TemplatePicker value={template} onChange={setTemplate} />

        {/* Push actions to the bottom so the card fills its height. */}
        <div className="mt-auto space-y-3 pt-2">
          <div className="flex gap-2">
            <Button
              variant="outline"
              className="flex-1 cursor-pointer"
              onClick={doPreview}
              disabled={send.isPending || !applicationId}
            >
              <Eye className="h-4 w-4" /> Preview
            </Button>
            <Button
              className="flex-1 cursor-pointer"
              onClick={doSend}
              disabled={send.isPending || !applicationId}
            >
              {send.isPending ? <Loader2 className="h-4 w-4 animate-spin" /> : <Send className="h-4 w-4" />}
              Send Email
            </Button>
          </div>
          <p className="text-xs text-muted-foreground">
            Every email is permanently recorded in the Email Logs for traceability.
          </p>
        </div>
      </Card>

      <Card className="flex flex-col p-6 lg:col-span-3">
        <div className="mb-4 flex items-center justify-between">
          <h2 className="text-sm font-semibold">Preview</h2>
          {preview ? (
            <Badge variant="secondary" className="max-w-[60%] truncate font-normal">
              {preview.subject}
            </Badge>
          ) : null}
        </div>
        {preview ? (
          <iframe
            // A srcDoc frame without sandbox inherits this origin; "" grants nothing.
            sandbox=""
            title="Email preview"
            srcDoc={preview.html}
            className="h-[520px] w-full flex-1 rounded-[var(--radius)] border border-border bg-white"
          />
        ) : (
          <div className="flex h-[520px] flex-1 flex-col items-center justify-center gap-3 rounded-[var(--radius)] border border-dashed border-border text-center">
            <div className="flex h-12 w-12 items-center justify-center rounded-full bg-muted">
              <Mail className="h-6 w-6 text-muted-foreground" />
            </div>
            <div>
              <p className="text-sm font-medium text-foreground">No preview yet</p>
              <p className="text-sm text-muted-foreground">
                Pick a recipient and template, then click Preview.
              </p>
            </div>
          </div>
        )}
      </Card>
    </div>
  );
}

function Logs() {
  const [page, setPage] = useState(1);
  const { data, isLoading } = useEmailLogs({ page, limit: 15 });
  const items = data?.items ?? [];

  return (
    <Card className="overflow-hidden p-0">
      <div className="max-h-[calc(100vh-22rem)] overflow-auto">
        <Table>
          <TableHeader className="sticky top-0 z-10 bg-card">
            <TableRow>
              <TableHead>Recipient</TableHead>
              <TableHead>Template</TableHead>
              <TableHead>Subject</TableHead>
              <TableHead>Sent By</TableHead>
              <TableHead>Sent At</TableHead>
              <TableHead>Status</TableHead>
              <TableHead className="w-12" />
            </TableRow>
          </TableHeader>
          <TableBody>
            {isLoading ? (
              Array.from({ length: 5 }).map((_, i) => (
                <TableRow key={i}><TableCell colSpan={7}><Skeleton className="h-6 w-full" /></TableCell></TableRow>
              ))
            ) : items.length === 0 ? (
              <TableRow>
                <TableCell colSpan={7} className="p-0">
                  <EmptyState icon={Mail} title="No emails sent yet" description="Sent emails are logged here permanently." />
                </TableCell>
              </TableRow>
            ) : (
              items.map((log) => (
                <TableRow key={log.id}>
                  <TableCell>
                    <p className="font-medium text-foreground">{log.recipientName}</p>
                    <p className="text-xs text-muted-foreground">{log.recipient}</p>
                  </TableCell>
                  <TableCell><Badge variant="secondary">{EMAIL_TEMPLATE_LABELS[log.template]}</Badge></TableCell>
                  <TableCell className="max-w-xs truncate text-muted-foreground">{log.subject}</TableCell>
                  <TableCell className="text-muted-foreground">{log.sentByName}</TableCell>
                  <TableCell className="text-muted-foreground">{fmtDateTime(log.sentAt)}</TableCell>
                  <TableCell>
                    <Badge
                      className={
                        log.deliveryStatus === "sent"
                          ? "bg-success/10 text-success border-transparent"
                          : "bg-destructive/10 text-destructive border-transparent"
                      }
                      variant="secondary"
                    >
                      {log.deliveryStatus}
                    </Badge>
                  </TableCell>
                  <TableCell>
                    {log.previewUrl ? (
                      <a href={log.previewUrl} target="_blank" rel="noreferrer" aria-label="Open preview" className="cursor-pointer">
                        <ExternalLink className="h-4 w-4 text-muted-foreground hover:text-foreground" />
                      </a>
                    ) : null}
                  </TableCell>
                </TableRow>
              ))
            )}
          </TableBody>
        </Table>
      </div>
      {data && data.totalPages > 1 ? (
        <div className="flex items-center justify-between gap-4 p-3 border-t border-border">
          <p className="text-sm text-muted-foreground">
            Page {page} of {data.totalPages}
          </p>
          <Pagination className="mx-0 w-auto">
            <PaginationContent>
              <PaginationItem>
                <PaginationPrevious
                  href="#"
                  onClick={(e) => {
                    e.preventDefault();
                    if (page > 1) setPage((p) => p - 1);
                  }}
                  className={page <= 1 ? "pointer-events-none opacity-50" : "cursor-pointer"}
                />
              </PaginationItem>
              <PaginationItem>
                <PaginationNext
                  href="#"
                  onClick={(e) => {
                    e.preventDefault();
                    if (page < data.totalPages) setPage((p) => p + 1);
                  }}
                  className={page >= data.totalPages ? "pointer-events-none opacity-50" : "cursor-pointer"}
                />
              </PaginationItem>
            </PaginationContent>
          </Pagination>
        </div>
      ) : null}
    </Card>
  );
}

function EmailsContent() {
  const sp = useSearchParams();
  const initialAppId = sp.get("applicationId") ?? "";
  return (
    <Tabs defaultValue="compose">
      <TabsList>
        <TabsTrigger value="compose" className="cursor-pointer">Compose</TabsTrigger>
        <TabsTrigger value="logs" className="cursor-pointer">Email Logs</TabsTrigger>
      </TabsList>
      <TabsContent value="compose" className="mt-4">
        <Composer initialApplicationId={initialAppId} />
      </TabsContent>
      <TabsContent value="logs" className="mt-4">
        <Logs />
      </TabsContent>
    </Tabs>
  );
}

export default function EmailsPage() {
  return (
    <>
      <PageHeader title="Email Center" description="Compose, preview, and send templated emails. All sends are logged." />
      <Suspense fallback={<Skeleton className="h-96 w-full" />}>
        <EmailsContent />
      </Suspense>
    </>
  );
}
