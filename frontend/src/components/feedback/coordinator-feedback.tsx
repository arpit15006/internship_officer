"use client";

import { useMemo, useState } from "react";
import { toast } from "sonner";
import { Search, X, Plus, Send, AlertTriangle, Mail, Check } from "lucide-react";
import { useDepartments } from "@/lib/queries/misc";
import {
  useCoordinatorRecipients,
  useSendCoordinatorFeedback,
} from "@/lib/queries/feedback";
import { Card } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Checkbox } from "@/components/ui/checkbox";
import { Badge } from "@/components/ui/badge";

const EMAIL_RE = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;

export function CoordinatorFeedback() {
  const { data: deptData } = useDepartments();
  const deptNames = useMemo(() => (deptData ?? []).map((d) => d.name), [deptData]);

  const [selected, setSelected] = useState<string[]>([]);
  const [deptQuery, setDeptQuery] = useState("");
  const [customEmail, setCustomEmail] = useState("");
  const [customEmails, setCustomEmails] = useState<string[]>([]);
  const [formLink, setFormLink] = useState("");

  const { data: recipients } = useCoordinatorRecipients(selected);
  const send = useSendCoordinatorFeedback();

  const filtered = useMemo(() => {
    const q = deptQuery.trim().toLowerCase();
    return q ? deptNames.filter((d) => d.toLowerCase().includes(q)) : deptNames;
  }, [deptNames, deptQuery]);

  const toggleDept = (name: string) =>
    setSelected((prev) => (prev.includes(name) ? prev.filter((d) => d !== name) : [...prev, name]));

  const allSelected = deptNames.length > 0 && selected.length === deptNames.length;
  const toggleSelectAll = () => setSelected(allSelected ? [] : [...deptNames]);

  const addCustom = () => {
    const e = customEmail.trim();
    if (!e) return;
    if (!EMAIL_RE.test(e)) { toast.error("Enter a valid email address"); return; }
    if (customEmails.some((x) => x.toLowerCase() === e.toLowerCase())) { setCustomEmail(""); return; }
    setCustomEmails((prev) => [...prev, e]);
    setCustomEmail("");
  };

  const assignedCount = (recipients ?? []).filter((r) => r.assigned).length;
  const canSend =
    formLink.trim().length > 0 &&
    (assignedCount > 0 || customEmails.length > 0) &&
    !send.isPending;

  const submit = () => {
    send.mutate(
      { departments: selected, customEmails, formLink: formLink.trim() },
      {
        onSuccess: (r) => {
          toast.success(`Feedback sent to ${r.sent} recipient(s).`);
          if (r.unassignedDepartments.length) {
            toast.warning(`No coordinator for: ${r.unassignedDepartments.join(", ")}`);
          }
          setSelected([]); setCustomEmails([]); setFormLink("");
        },
        onError: (e) => toast.error(e instanceof Error ? e.message : "Failed to send."),
      },
    );
  };

  return (
    <div className="grid gap-4 lg:grid-cols-2">
      {/* Left: pick departments */}
      <Card className="flex flex-col p-4">
        <div className="mb-2 flex items-center justify-between gap-2">
          <Label className="text-sm font-semibold">1. Select department(s)</Label>
          <button
            type="button"
            onClick={toggleSelectAll}
            disabled={deptNames.length === 0}
            className="text-xs font-semibold text-indigo-600 hover:underline disabled:opacity-50"
          >
            {allSelected ? "Clear all" : `Select all (${deptNames.length})`}
          </button>
        </div>
        <div className="relative mb-2">
          <Search className="absolute left-2.5 top-1/2 h-3.5 w-3.5 -translate-y-1/2 text-muted-foreground" />
          <Input placeholder="Search department…" className="pl-8" value={deptQuery} onChange={(e) => setDeptQuery(e.target.value)} />
        </div>
        {selected.length > 0 ? (
          <div className="mb-2 flex flex-wrap gap-1.5">
            {selected.map((d) => (
              <Badge key={d} variant="secondary" className="gap-1 pr-1">
                <span className="max-w-[220px] truncate">{d}</span>
                <button onClick={() => toggleDept(d)} aria-label={`Remove ${d}`} className="rounded-sm hover:bg-muted"><X className="h-3 w-3" /></button>
              </Badge>
            ))}
          </div>
        ) : null}
        <div className="max-h-64 overflow-y-auto rounded-md border border-border">
          {filtered.length === 0 ? (
            <p className="p-3 text-sm text-muted-foreground">No department matches.</p>
          ) : (
            filtered.map((d) => (
              <label key={d} className="flex cursor-pointer items-center gap-2 border-b border-border/60 px-3 py-2 text-sm last:border-0 hover:bg-accent/40">
                <Checkbox checked={selected.includes(d)} onCheckedChange={() => toggleDept(d)} />
                <span className="min-w-0 flex-1 break-words">{d}</span>
              </label>
            ))
          )}
        </div>
      </Card>

      {/* Right: recipients + custom mails + link + send */}
      <Card className="flex flex-col gap-4 p-4">
        <div>
          <Label className="mb-2 block text-sm font-semibold">2. Coordinator recipients</Label>
          {selected.length === 0 ? (
            <p className="text-sm text-muted-foreground">Select one or more departments to see their coordinators.</p>
          ) : (
            <div className="space-y-1.5">
              {(recipients ?? []).map((r) => (
                <div key={r.department} className="flex items-start gap-2 rounded-md border border-border px-3 py-2 text-sm">
                  {r.assigned ? (
                    <>
                      <Mail className="mt-0.5 h-4 w-4 shrink-0 text-emerald-600" />
                      <div className="min-w-0">
                        <div className="font-medium break-words">{r.department}</div>
                        <div className="text-muted-foreground break-all">{r.coordinatorName ? `${r.coordinatorName} · ` : ""}{r.email}</div>
                      </div>
                    </>
                  ) : (
                    <>
                      <AlertTriangle className="mt-0.5 h-4 w-4 shrink-0 text-amber-500" />
                      <div className="min-w-0">
                        <div className="font-medium break-words">{r.department}</div>
                        <div className="text-amber-600">Coordinator not assigned — assign it first, then send again. (You can still use a custom mail below.)</div>
                      </div>
                    </>
                  )}
                </div>
              ))}
            </div>
          )}
        </div>

        <div>
          <Label className="mb-2 block text-sm font-semibold">3. Add custom mail (optional)</Label>
          <div className="flex gap-2">
            <Input placeholder="name@paruluniversity.ac.in" value={customEmail}
              onChange={(e) => setCustomEmail(e.target.value)}
              onKeyDown={(e) => { if (e.key === "Enter") { e.preventDefault(); addCustom(); } }} />
            <Button type="button" variant="outline" onClick={addCustom} className="shrink-0"><Plus className="h-4 w-4" /></Button>
          </div>
          {customEmails.length > 0 ? (
            <div className="mt-2 flex flex-wrap gap-1.5">
              {customEmails.map((e) => (
                <Badge key={e} variant="secondary" className="gap-1 pr-1">
                  <span className="max-w-[220px] truncate">{e}</span>
                  <button onClick={() => setCustomEmails((prev) => prev.filter((x) => x !== e))} aria-label={`Remove ${e}`} className="rounded-sm hover:bg-muted"><X className="h-3 w-3" /></button>
                </Badge>
              ))}
            </div>
          ) : null}
        </div>

        <div>
          <Label className="mb-2 block text-sm font-semibold">4. Google Form link</Label>
          <Input placeholder="https://forms.gle/…" value={formLink} onChange={(e) => setFormLink(e.target.value)} />
        </div>

        <Button onClick={submit} disabled={!canSend} className="gap-2 self-end">
          {send.isPending ? "Sending…" : <>Send Feedback <Send className="h-4 w-4" /></>}
        </Button>
      </Card>
    </div>
  );
}
