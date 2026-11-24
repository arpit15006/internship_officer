"use client";

import { useRef, useState } from "react";
import {
  Ban,
  Bold,
  Braces,
  CalendarCheck,
  CheckCircle2,
  ChevronDown,
  Eye,
  FileText,
  GraduationCap,
  Highlighter,
  Loader2,
  Mail,
  MessageSquare,
  RotateCcw,
  Save,
  Star,
  UserCheck,
  XCircle,
} from "lucide-react";
import { toast } from "sonner";
import type { EditableEmailTemplate, EmailTemplatePreview } from "@icmp/shared";
import { Button } from "@/components/ui/button";
import { Card } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Textarea } from "@/components/ui/textarea";
import { Separator } from "@/components/ui/separator";
import { Dialog, DialogContent, DialogHeader, DialogTitle } from "@/components/ui/dialog";
import { Skeleton } from "@/components/ui/skeleton";
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuLabel,
  DropdownMenuSeparator,
  DropdownMenuTrigger,
} from "@/components/ui/dropdown-menu";
import { ConfirmDialog } from "@/components/confirm-dialog";
import { EmptyState } from "@/components/empty-state";
import { cn } from "@/lib/utils";
import { fmtDateTime } from "@/lib/format";
import {
  previewEmailTemplate,
  useEmailTemplates,
  useResetEmailTemplate,
  useSaveEmailTemplate,
} from "@/lib/queries/email-templates";

const ICONS: Record<string, typeof Mail> = {
  application_submitted: FileText,
  interview_scheduled: CalendarCheck,
  rejection: XCircle,
  selected_for_training: Star,
  offer_letter: Mail,
  training_completed: GraduationCap,
  student_joined: UserCheck,
  terminated: Ban,
  internship_completed: CheckCircle2,
  student_feedback_request: MessageSquare,
  coordinator_feedback_request: MessageSquare,
};

const GROUPS: { audience: EditableEmailTemplate["audience"]; title: string }[] = [
  { audience: "student", title: "To students" },
  { audience: "internship_cell", title: "To the Internship Cell" },
  { audience: "coordinator", title: "To coordinators" },
  { audience: "several", title: "To several people" },
];

/** Who a preview shows as the recipient, per audience. */
const SAMPLE_TO: Record<EditableEmailTemplate["audience"], string> = {
  student: "Aarav Sharma (student)",
  internship_cell: "Internship Cell inbox",
  coordinator: "Department coordinator",
  several: "Student, Internship Cell and coordinator",
};

type Draft = { subject: string; body: string };


/**
 * Emails → Templates. Pick a template, edit its subject and message, preview
 * it with sample values, save. Saved text is what every new mail of that kind
 * uses; the branded header and footer are fixed.
 */
export function TemplateEditor() {
  const { data: templates, isLoading } = useEmailTemplates();
  const save = useSaveEmailTemplate();
  const reset = useResetEmailTemplate();
  const [selectedKey, setSelectedKey] = useState<string | null>(null);
  // Unsaved edits, per template: switching templates keeps them.
  const [drafts, setDrafts] = useState<Record<string, Draft>>({});
  const [preview, setPreview] = useState<(EmailTemplatePreview & { key: string; of: Draft }) | null>(null);
  const [previewing, setPreviewing] = useState(false);
  const [previewOpen, setPreviewOpen] = useState(false);
  const [confirmReset, setConfirmReset] = useState(false);
  const bodyRef = useRef<HTMLTextAreaElement>(null);
  const subjectRef = useRef<HTMLInputElement>(null);
  const lastFocus = useRef<"subject" | "body">("body");

  if (isLoading) {
    return (
      <div className="grid gap-4 lg:grid-cols-[15rem_minmax(0,1fr)]">
        <Skeleton className="h-[30rem]" />
        <Skeleton className="h-[30rem]" />
      </div>
    );
  }
  const selected = templates?.find((t) => t.key === (selectedKey ?? templates[0]?.key));
  if (!templates?.length || !selected) {
    return <EmptyState icon={Mail} title="No templates" description="No email templates are available." />;
  }

  const draftOf = (t: EditableEmailTemplate): Draft => drafts[t.key] ?? { subject: t.subject, body: t.body };
  const isDirty = (t: EditableEmailTemplate) => {
    const d = draftOf(t);
    return d.subject !== t.subject || d.body !== t.body;
  };
  const draft = draftOf(selected);
  const dirty = isDirty(selected);
  const empty = !draft.subject.trim() || !draft.body.trim();
  const isDefault = draft.subject === selected.defaultSubject && draft.body === selected.defaultBody;
  const valuePlaceholders = selected.placeholders.filter((p) => p.key !== "details" && p.key !== "button");
  const blockPlaceholders = selected.placeholders.filter((p) => p.key === "details" || p.key === "button");

  const setDraft = (d: Draft) => setDrafts((all) => ({ ...all, [selected.key]: d }));
  const clearDraft = () =>
    setDrafts((all) => {
      const next = { ...all };
      delete next[selected.key];
      return next;
    });

  const shownPreview = preview?.key === selected.key ? preview : null;

  const doPreview = () => {
    if (empty) return toast.error("Subject and message cannot be empty");
    setPreviewing(true);
    const of = { ...draft };
    previewEmailTemplate(selected.key, of)
      .then((r) => {
        setPreview({ ...r, key: selected.key, of });
        setPreviewOpen(true);
      })
      .catch((e) => toast.error(e instanceof Error ? e.message : "Preview failed"))
      .finally(() => setPreviewing(false));
  };

  const doSave = () =>
    save.mutate(
      { key: selected.key, input: draft },
      {
        onSuccess: () => {
          clearDraft();
          toast.success("Template saved", { description: "New emails of this kind will use it." });
        },
        onError: (e) => toast.error(e instanceof Error ? e.message : "Could not save"),
      },
    );

  /** Replace the selection in the field that had focus last, then restore the cursor. */
  const edit = (fn: (selectedText: string) => string, field = lastFocus.current) => {
    const el = field === "subject" ? subjectRef.current : bodyRef.current;
    const value = draft[field];
    const start = el?.selectionStart ?? value.length;
    const end = el?.selectionEnd ?? value.length;
    const inserted = fn(value.slice(start, end));
    setDraft({ ...draft, [field]: value.slice(0, start) + inserted + value.slice(end) });
    requestAnimationFrame(() => {
      el?.focus();
      el?.setSelectionRange(start + inserted.length, start + inserted.length);
    });
  };
  const insertValue = (key: string) => edit(() => `{{${key}}}`);
  const insertBlock = (key: string) => edit(() => `\n\n{{${key}}}\n\n`, "body");
  const makeBold = () => edit((sel) => `**${sel || "bold text"}**`, "body");
  const makeHighlight = () =>
    edit((sel) => `\n\n${(sel || "Highlighted text").split("\n").map((l) => `> ${l}`).join("\n")}\n\n`, "body");

  return (
    <div className="grid items-start gap-4 lg:grid-cols-[15rem_minmax(0,1fr)]">
      {/* ── Template list, grouped by who receives the mail ─────────────── */}
      <Card className="gap-0 p-2 lg:sticky lg:top-4">
        {GROUPS.map((group, gi) => {
          const items = templates.filter((t) => t.audience === group.audience);
          if (!items.length) return null;
          return (
            <div key={group.audience}>
              {gi > 0 ? <Separator className="my-2" /> : null}
              <p className="px-2.5 pb-1 pt-1.5 text-[11px] font-semibold uppercase tracking-wider text-muted-foreground">
                {group.title}
              </p>
              <ul className="space-y-0.5">
                {items.map((t) => {
                  const Icon = ICONS[t.key] ?? Mail;
                  const active = t.key === selected.key;
                  const unsaved = isDirty(t);
                  return (
                    <li key={t.key}>
                      <button
                        type="button"
                        onClick={() => setSelectedKey(t.key)}
                        aria-current={active ? "true" : undefined}
                        className={cn(
                          "flex w-full cursor-pointer items-center gap-2.5 rounded-md px-2.5 py-2 text-left text-sm transition-colors",
                          active ? "bg-primary/10 font-medium text-primary" : "text-foreground hover:bg-muted",
                        )}
                      >
                        <Icon className={cn("h-4 w-4 shrink-0", active ? "text-primary" : "text-muted-foreground")} />
                        <span className="min-w-0 flex-1 truncate">{t.label}</span>
                        {unsaved ? (
                          <span className="h-2 w-2 shrink-0 rounded-full bg-warning" title="Unsaved changes" />
                        ) : t.customised ? (
                          <span className="h-2 w-2 shrink-0 rounded-full bg-primary" title="Edited" />
                        ) : null}
                      </button>
                    </li>
                  );
                })}
              </ul>
            </div>
          );
        })}
        <Separator className="my-2" />
        <div className="flex flex-wrap gap-x-3 gap-y-1 px-2.5 pb-1 text-[11px] text-muted-foreground">
          <span className="flex items-center gap-1.5"><span className="h-2 w-2 rounded-full bg-primary" /> Edited</span>
          <span className="flex items-center gap-1.5"><span className="h-2 w-2 rounded-full bg-warning" /> Unsaved</span>
        </div>
      </Card>

      {/* ── Editor ─────────────────────────────────────────────────────── */}
      <Card className="min-w-0 gap-0 p-0">
        <div className="flex items-start justify-between gap-3 p-5">
          <div className="min-w-0">
            <div className="flex flex-wrap items-center gap-2">
              <h3 className="text-base font-semibold">{selected.label}</h3>
              {dirty ? (
                <Badge variant="outline" className="border-warning/40 text-warning">Unsaved</Badge>
              ) : selected.customised ? (
                <Badge variant="secondary">Edited</Badge>
              ) : (
                <Badge variant="outline" className="text-muted-foreground">Default</Badge>
              )}
            </div>
            <p className="mt-1 text-sm text-muted-foreground">{selected.description}</p>
            {selected.customised && selected.updatedAt ? (
              <p className="mt-1 text-xs text-muted-foreground">
                Last saved by {selected.updatedByName || "an officer"} · {fmtDateTime(selected.updatedAt)}
              </p>
            ) : null}
          </div>
        </div>
        <Separator />

        <div className="space-y-5 p-5">
          <div className="space-y-1.5">
            <Label htmlFor="tpl-subject">Subject</Label>
            <Input
              id="tpl-subject"
              ref={subjectRef}
              value={draft.subject}
              maxLength={200}
              aria-invalid={!draft.subject.trim()}
              onFocus={() => (lastFocus.current = "subject")}
              onChange={(e) => setDraft({ ...draft, subject: e.target.value })}
            />
          </div>

          <div className="space-y-1.5">
            <Label htmlFor="tpl-body">Message</Label>
            <div className="overflow-hidden rounded-md border border-input focus-within:border-ring focus-within:ring-1 focus-within:ring-ring/50">
              {/* Toolbar */}
              <div className="flex flex-wrap items-center gap-1 border-b border-border bg-muted/40 px-1.5 py-1">
                <DropdownMenu>
                  <DropdownMenuTrigger asChild>
                    <Button type="button" variant="ghost" size="sm" className="h-7 cursor-pointer gap-1.5 px-2 text-xs">
                      <Braces className="h-3.5 w-3.5" /> Insert value <ChevronDown className="h-3 w-3 opacity-60" />
                    </Button>
                  </DropdownMenuTrigger>
                  <DropdownMenuContent align="start" className="min-w-56">
                    <DropdownMenuLabel className="text-xs text-muted-foreground">Filled in when sent</DropdownMenuLabel>
                    {valuePlaceholders.map((ph) => (
                      <DropdownMenuItem key={ph.key} className="cursor-pointer" onClick={() => insertValue(ph.key)}>
                        <span className="flex-1">{ph.label}</span>
                        <code className="text-[10px] text-muted-foreground">{`{{${ph.key}}}`}</code>
                      </DropdownMenuItem>
                    ))}
                    {blockPlaceholders.length ? (
                      <>
                        <DropdownMenuSeparator />
                        <DropdownMenuLabel className="text-xs text-muted-foreground">Blocks (own line)</DropdownMenuLabel>
                        {blockPlaceholders.map((ph) => (
                          <DropdownMenuItem key={ph.key} className="cursor-pointer" onClick={() => insertBlock(ph.key)}>
                            <span className="flex-1">{ph.label.replace(/ \(own line\)$/, "")}</span>
                            <code className="text-[10px] text-muted-foreground">{`{{${ph.key}}}`}</code>
                          </DropdownMenuItem>
                        ))}
                      </>
                    ) : null}
                  </DropdownMenuContent>
                </DropdownMenu>
                <Separator orientation="vertical" className="mx-0.5 h-4" />
                <Button
                  type="button"
                  variant="ghost"
                  size="sm"
                  className="h-7 cursor-pointer gap-1.5 px-2 text-xs"
                  onClick={makeBold}
                  title="Bold (wraps the selected text in **)"
                >
                  <Bold className="h-3.5 w-3.5" /> Bold
                </Button>
                <Button
                  type="button"
                  variant="ghost"
                  size="sm"
                  className="h-7 cursor-pointer gap-1.5 px-2 text-xs"
                  onClick={makeHighlight}
                  title="Highlighted box (lines starting with >)"
                >
                  <Highlighter className="h-3.5 w-3.5" /> Highlight
                </Button>
              </div>
              <Textarea
                id="tpl-body"
                ref={bodyRef}
                value={draft.body}
                maxLength={10000}
                aria-invalid={!draft.body.trim()}
                onFocus={() => (lastFocus.current = "body")}
                onChange={(e) => setDraft({ ...draft, body: e.target.value })}
                className="max-h-[28rem] min-h-72 resize-y border-0 bg-background px-3 py-2.5 text-sm leading-relaxed focus-visible:ring-0 md:text-sm"
              />
            </div>
            <p className="text-xs text-muted-foreground">
              Leave a blank line between paragraphs. The university header and footer are added automatically.
            </p>
          </div>
        </div>

        <Separator />
        <div className="flex flex-wrap items-center gap-2 p-4">
          <Button className="cursor-pointer" onClick={doSave} disabled={!dirty || empty || save.isPending}>
            {save.isPending ? <Loader2 className="h-4 w-4 animate-spin" /> : <Save className="h-4 w-4" />} Save changes
          </Button>
          <Button variant="outline" className="cursor-pointer" onClick={doPreview} disabled={previewing || empty}>
            {previewing ? <Loader2 className="h-4 w-4 animate-spin" /> : <Eye className="h-4 w-4" />} Preview
          </Button>
          <Button variant="ghost" className="cursor-pointer" disabled={!dirty} onClick={clearDraft}>
            Discard
          </Button>
          <Button
            variant="ghost"
            className="ml-auto cursor-pointer text-muted-foreground"
            disabled={isDefault && !selected.customised}
            onClick={() => setConfirmReset(true)}
          >
            <RotateCcw className="h-4 w-4" /> Reset to default
          </Button>
        </div>
      </Card>

      {/* ── Preview: opens from the Preview button ─────────────────────── */}
      <Dialog open={previewOpen} onOpenChange={setPreviewOpen}>
        <DialogContent className="max-h-[92vh] gap-0 overflow-hidden p-0 sm:max-w-3xl">
          <DialogHeader className="border-b border-border px-5 py-4">
            <DialogTitle className="flex items-center gap-2 text-sm">
              Preview <Badge variant="outline" className="font-normal text-muted-foreground">Sample values</Badge>
            </DialogTitle>
          </DialogHeader>
          {shownPreview ? (
            <>
              <dl className="grid grid-cols-[4.5rem_1fr] gap-x-2 gap-y-1 border-b border-border px-5 py-3 text-sm">
                <dt className="text-muted-foreground">From</dt>
                <dd className="truncate">Internship Cell, Parul University</dd>
                <dt className="text-muted-foreground">To</dt>
                <dd className="truncate">{SAMPLE_TO[selected.audience]}</dd>
                <dt className="text-muted-foreground">Subject</dt>
                <dd className="truncate font-medium">{shownPreview.subject}</dd>
              </dl>
              <iframe
                // Sandboxed: the preview is our own rendered HTML, but it never needs scripts.
                title="Email preview"
                sandbox=""
                srcDoc={shownPreview.html}
                className="h-[62vh] w-full bg-[#f4f5f7]"
              />
            </>
          ) : null}
          <p className="border-t border-border px-5 py-3 text-xs text-muted-foreground">
            Sample values are filled in here. Real emails use each recipient&apos;s own details.
          </p>
        </DialogContent>
      </Dialog>

      <ConfirmDialog
        open={confirmReset}
        onOpenChange={setConfirmReset}
        title="Reset to the default text?"
        description="Your saved version of this template is removed and new emails use the built-in text again."
        confirmLabel="Reset"
        destructive
        loading={reset.isPending}
        onConfirm={() => {
          if (!selected.customised) {
            // Nothing saved yet: just drop the unsaved edit.
            clearDraft();
            setConfirmReset(false);
            return;
          }
          reset.mutate(selected.key, {
            onSuccess: () => {
              clearDraft();
              setConfirmReset(false);
              toast.success("Template reset to default");
            },
            onError: (e) => toast.error(e instanceof Error ? e.message : "Could not reset"),
          });
        }}
      />
    </div>
  );
}
