"use client";

import { useMemo, useState } from "react";
import { toast } from "sonner";
import { Send, Users, Search } from "lucide-react";
import { useInterningStudents, useSendStudentFeedback } from "@/lib/queries/feedback";
import { StatusBadge } from "@/components/status-badge";
import { EmptyState } from "@/components/empty-state";
import { Card } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Checkbox } from "@/components/ui/checkbox";
import { Skeleton } from "@/components/ui/skeleton";
import {
  Table, TableBody, TableCell, TableHead, TableHeader, TableRow,
} from "@/components/ui/table";
import {
  Dialog, DialogContent, DialogFooter, DialogHeader, DialogTitle, DialogDescription,
} from "@/components/ui/dialog";
import type { ApplicationStatus } from "@icmp/shared";

export function StudentFeedback() {
  const { data, isLoading } = useInterningStudents();
  const send = useSendStudentFeedback();

  const [search, setSearch] = useState("");
  const [selected, setSelected] = useState<Set<string>>(new Set());
  const [dialogOpen, setDialogOpen] = useState(false);
  const [formLink, setFormLink] = useState("");

  const rows = useMemo(() => {
    const q = search.trim().toLowerCase();
    const all = data ?? [];
    return q
      ? all.filter((s) =>
          s.studentName.toLowerCase().includes(q) ||
          s.enrollmentNumber.toLowerCase().includes(q) ||
          (s.advertisementTitle ?? "").toLowerCase().includes(q))
      : all;
  }, [data, search]);

  const allSelected = rows.length > 0 && rows.every((r) => selected.has(r.id));
  const toggleAll = () =>
    setSelected(() => (allSelected ? new Set() : new Set(rows.map((r) => r.id))));
  const toggleOne = (id: string) =>
    setSelected((prev) => {
      const next = new Set(prev);
      next.has(id) ? next.delete(id) : next.add(id);
      return next;
    });

  const submit = () => {
    const ids = [...selected];
    if (ids.length === 0 || !formLink.trim()) return;
    send.mutate(
      { applicationIds: ids, formLink: formLink.trim() },
      {
        onSuccess: (r) => {
          toast.success(`Feedback form sent to ${r.sent} student(s).${r.skipped ? ` ${r.skipped} skipped.` : ""}`);
          setDialogOpen(false); setFormLink(""); setSelected(new Set());
        },
        onError: (e) => toast.error(e instanceof Error ? e.message : "Failed to send."),
      },
    );
  };

  return (
    <div className="space-y-4">
      <div className="flex flex-wrap items-center gap-3">
        <div className="relative min-w-[220px] flex-1">
          <Search className="absolute left-2.5 top-1/2 h-3.5 w-3.5 -translate-y-1/2 text-muted-foreground" />
          <Input placeholder="Search interning students…" className="pl-8" value={search} onChange={(e) => setSearch(e.target.value)} />
        </div>
        <div className="ml-auto flex items-center gap-3">
          {selected.size > 0 ? <span className="text-sm font-medium">{selected.size} selected</span> : null}
          <Button className="gap-2" disabled={selected.size === 0} onClick={() => { setFormLink(""); setDialogOpen(true); }}>
            <Send className="h-4 w-4" /> Send Feedback Form
          </Button>
        </div>
      </div>

      <Card className="overflow-hidden p-0">
        <div className="overflow-auto">
          <Table>
            <TableHeader className="sticky top-0 z-10 bg-card">
              <TableRow>
                <TableHead className="w-10"><Checkbox checked={allSelected} onCheckedChange={toggleAll} aria-label="Select all" /></TableHead>
                <TableHead>Student</TableHead>
                <TableHead>Enrollment</TableHead>
                <TableHead>Interning As</TableHead>
                <TableHead>Where (Department)</TableHead>
                <TableHead>Status</TableHead>
              </TableRow>
            </TableHeader>
            <TableBody>
              {isLoading ? (
                Array.from({ length: 5 }).map((_, i) => (
                  <TableRow key={i}><TableCell colSpan={6}><Skeleton className="h-6 w-full" /></TableCell></TableRow>
                ))
              ) : rows.length === 0 ? (
                <TableRow><TableCell colSpan={6} className="p-0">
                  <EmptyState icon={Users} title="No interning students" description="Students whose internship has started or completed will appear here." />
                </TableCell></TableRow>
              ) : (
                rows.map((s) => (
                  <TableRow key={s.id}>
                    <TableCell><Checkbox checked={selected.has(s.id)} onCheckedChange={() => toggleOne(s.id)} aria-label={`Select ${s.studentName}`} /></TableCell>
                    <TableCell>
                      <div className="font-medium text-foreground">{s.studentName}</div>
                      <div className="text-xs text-muted-foreground break-all">{s.email}{s.gender ? ` · ${s.gender}` : ""}</div>
                    </TableCell>
                    <TableCell className="font-mono text-xs text-muted-foreground">{s.enrollmentNumber}</TableCell>
                    <TableCell className="whitespace-nowrap">{s.advertisementTitle || "—"}</TableCell>
                    <TableCell className="whitespace-nowrap text-muted-foreground">{s.assignedDepartment || s.postDepartment || "—"}</TableCell>
                    <TableCell><StatusBadge status={s.status as ApplicationStatus} /></TableCell>
                  </TableRow>
                ))
              )}
            </TableBody>
          </Table>
        </div>
      </Card>

      <Dialog open={dialogOpen} onOpenChange={(o) => { if (!o) setDialogOpen(false); }}>
        <DialogContent>
          <DialogHeader>
            <DialogTitle>Send Feedback Form</DialogTitle>
            <DialogDescription>
              Paste the Google Form link. It will be emailed to the {selected.size} selected student(s) with a note that filling it is mandatory.
            </DialogDescription>
          </DialogHeader>
          <div className="space-y-1.5">
            <Label htmlFor="student-form-link">Google Form link</Label>
            <Input id="student-form-link" placeholder="https://forms.gle/…" value={formLink} onChange={(e) => setFormLink(e.target.value)} autoFocus />
          </div>
          <DialogFooter>
            <Button variant="outline" onClick={() => setDialogOpen(false)}>Cancel</Button>
            <Button className="gap-2" onClick={submit} disabled={send.isPending || !formLink.trim() || selected.size === 0}>
              {send.isPending ? "Sending…" : <>Send to {selected.size} <Send className="h-4 w-4" /></>}
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>
    </div>
  );
}
