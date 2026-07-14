"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";
import { Search, MoreHorizontal, Star, X, CheckCircle2, FileText } from "lucide-react";
import { toast } from "sonner";
import {
  APPLICATION_STATUSES,
  DEPARTMENTS,
  type ApplicationQuery,
  type ApplicationStatus,
} from "@icmp/shared";
import { StatusBadge } from "@/components/status-badge";
import { EmptyState } from "@/components/empty-state";
import { PaginationBar } from "@/components/pagination-bar";
import { RejectDialog } from "@/components/applications/reject-dialog";
import { RoundDialog } from "@/components/applications/round-dialog";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Card } from "@/components/ui/card";
import { Checkbox } from "@/components/ui/checkbox";
import { Skeleton } from "@/components/ui/skeleton";
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from "@/components/ui/table";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuSeparator,
  DropdownMenuTrigger,
} from "@/components/ui/dropdown-menu";
import {
  useApplications,
  useBulkReject,
  useBulkShortlist,
  useRoundComplete,
  useShortlist,
} from "@/lib/queries/applications";
import { useRejectWithUndo } from "@/lib/use-reject-with-undo";
import { fmtDate } from "@/lib/format";

const ALL = "__all__";

const STATUS_ITEMS: Record<string, string> = {
  [ALL]: "All statuses",
  ...Object.fromEntries(APPLICATION_STATUSES.map((s) => [s, s === "Round1Completed" ? "Round 1 Completed" : s])),
};
const DEPT_ITEMS: Record<string, string> = {
  [ALL]: "All departments",
  ...Object.fromEntries(DEPARTMENTS.map((d) => [d, d])),
};

export function ApplicationsTable({
  fixed,
  title,
}: {
  /** Locked filters (e.g. status=Shortlisted for the Shortlisted page). */
  fixed?: Partial<ApplicationQuery>;
  title?: string;
}) {
  const router = useRouter();
  const [page, setPage] = useState(1);
  const [search, setSearch] = useState("");
  const [status, setStatus] = useState<string>(ALL);
  const [department, setDepartment] = useState<string>(ALL);
  const [cgpaMin, setCgpaMin] = useState("");
  const [dateFrom, setDateFrom] = useState("");
  const [dateTo, setDateTo] = useState("");
  const [selected, setSelected] = useState<Set<string>>(new Set());

  const [rejectTarget, setRejectTarget] = useState<{ id: string; name: string } | null>(null);
  const [bulkReject, setBulkReject] = useState(false);
  const [roundTarget, setRoundTarget] = useState<string | null>(null);

  const { data, isLoading } = useApplications({
    page,
    limit: 10,
    search: search || undefined,
    status: status === ALL ? undefined : (status as ApplicationStatus),
    department: department === ALL ? undefined : (department as (typeof DEPARTMENTS)[number]),
    cgpaMin: cgpaMin ? Number(cgpaMin) : undefined,
    dateFrom: dateFrom || undefined,
    dateTo: dateTo || undefined,
    ...fixed,
  });

  const shortlist = useShortlist();
  const round = useRoundComplete();
  const bulkShortlist = useBulkShortlist();
  const bulkRejectM = useBulkReject();
  const { rejectWithUndo } = useRejectWithUndo();

  const items = data?.items ?? [];
  const allSelected = items.length > 0 && items.every((a) => selected.has(a.id));

  const toggleAll = () => {
    setSelected((prev) => {
      if (allSelected) return new Set();
      return new Set(items.map((a) => a.id));
    });
  };
  const toggleOne = (id: string) =>
    setSelected((prev) => {
      const next = new Set(prev);
      next.has(id) ? next.delete(id) : next.add(id);
      return next;
    });

  const selectedIds = [...selected];

  return (
    <div className="flex h-[calc(100vh-12rem)] flex-col gap-4">
      <Card className="shrink-0 p-4">
        <div className="flex flex-col gap-3 sm:flex-row sm:flex-wrap sm:items-center">
          <div className="relative min-w-[180px] flex-1">
            <Search className="absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-muted-foreground" />
            <Input
              placeholder="Name or enrollment…"
              className="pl-9"
              value={search}
              onChange={(e) => { setSearch(e.target.value); setPage(1); }}
              aria-label="Search applications"
            />
          </div>
          {!fixed?.status ? (
            <Select items={STATUS_ITEMS} value={status} onValueChange={(v) => { setStatus(v ?? ALL); setPage(1); }}>
              <SelectTrigger className="w-40 shrink-0" aria-label="Filter by status"><SelectValue /></SelectTrigger>
              <SelectContent>
                <SelectItem value={ALL}>All statuses</SelectItem>
                {APPLICATION_STATUSES.map((s) => <SelectItem key={s} value={s}>{s === "Round1Completed" ? "Round 1 Completed" : s}</SelectItem>)}
              </SelectContent>
            </Select>
          ) : null}
          <Select items={DEPT_ITEMS} value={department} onValueChange={(v) => { setDepartment(v ?? ALL); setPage(1); }}>
            <SelectTrigger className="w-48 shrink-0" aria-label="Filter by department"><SelectValue /></SelectTrigger>
            <SelectContent className="min-w-56">
              <SelectItem value={ALL}>All departments</SelectItem>
              {DEPARTMENTS.map((d) => <SelectItem key={d} value={d}>{d}</SelectItem>)}
            </SelectContent>
          </Select>
          <Input
            type="number" step="0.1" min={0} max={10}
            placeholder="Min CGPA"
            className="w-28 shrink-0"
            value={cgpaMin}
            onChange={(e) => { setCgpaMin(e.target.value); setPage(1); }}
            aria-label="Minimum CGPA"
          />
          <Input type="date" className="w-40 shrink-0" value={dateFrom} onChange={(e) => { setDateFrom(e.target.value); setPage(1); }} aria-label="Applied from" />
          <Input type="date" className="w-40 shrink-0" value={dateTo} onChange={(e) => { setDateTo(e.target.value); setPage(1); }} aria-label="Applied to" />
        </div>
      </Card>

      {selectedIds.length > 0 ? (
        <div className="flex shrink-0 flex-wrap items-center gap-2 rounded-lg border border-border bg-accent/40 px-4 py-2.5">
          <span className="text-sm font-medium">{selectedIds.length} selected</span>
          <div className="ml-auto flex gap-2">
            <Button
              size="sm" variant="outline" className="cursor-pointer"
              onClick={() =>
                bulkShortlist.mutate(selectedIds, {
                  onSuccess: (r) => { toast.success(`${r.updated} shortlisted`); setSelected(new Set()); },
                })
              }
            >
              <Star className="h-4 w-4" /> Shortlist
            </Button>
            <Button size="sm" variant="outline" className="cursor-pointer text-destructive" onClick={() => setBulkReject(true)}>
              <X className="h-4 w-4" /> Reject
            </Button>
          </div>
        </div>
      ) : null}

      <Card className="flex min-h-0 flex-1 flex-col overflow-hidden p-0">
        <div className="min-h-0 flex-1 overflow-auto">
          <Table>
            <TableHeader className="sticky top-0 z-10 bg-card">
              <TableRow>
                <TableHead className="w-10">
                  <Checkbox checked={allSelected} onCheckedChange={toggleAll} aria-label="Select all" />
                </TableHead>
                <TableHead>Student</TableHead>
                <TableHead>Enrollment</TableHead>
                <TableHead>Department</TableHead>
                <TableHead className="text-right">CGPA</TableHead>
                <TableHead className="text-right">Attendance</TableHead>
                <TableHead>Status</TableHead>
                <TableHead>Applied</TableHead>
                <TableHead className="w-12" />
              </TableRow>
            </TableHeader>
            <TableBody>
              {isLoading ? (
                Array.from({ length: 6 }).map((_, i) => (
                  <TableRow key={i}><TableCell colSpan={9}><Skeleton className="h-6 w-full" /></TableCell></TableRow>
                ))
              ) : items.length === 0 ? (
                <TableRow>
                  <TableCell colSpan={9} className="p-0">
                    <EmptyState icon={FileText} title="No applications found" description="Adjust filters to see more." />
                  </TableCell>
                </TableRow>
              ) : (
                items.map((app) => (
                  <TableRow key={app.id} className="cursor-pointer" onClick={() => router.push(`/applications/${app.id}`)}>
                    <TableCell onClick={(e) => e.stopPropagation()}>
                      <Checkbox
                        checked={selected.has(app.id)}
                        onCheckedChange={() => toggleOne(app.id)}
                        aria-label={`Select ${app.studentName}`}
                      />
                    </TableCell>
                    <TableCell className="font-medium text-foreground">{app.studentName}</TableCell>
                    <TableCell className="font-mono text-xs text-muted-foreground">{app.enrollmentNumber}</TableCell>
                    <TableCell className="text-muted-foreground">{app.department}</TableCell>
                    <TableCell className="text-right tabular-nums">{app.cgpa.toFixed(2)}</TableCell>
                    <TableCell className="text-right tabular-nums">{app.attendance}%</TableCell>
                    <TableCell><StatusBadge status={app.status} /></TableCell>
                    <TableCell className="text-muted-foreground">{fmtDate(app.appliedDate)}</TableCell>
                    <TableCell onClick={(e) => e.stopPropagation()}>
                      <DropdownMenu>
                        <DropdownMenuTrigger asChild>
                          <Button variant="ghost" size="icon" className="h-8 w-8 cursor-pointer" aria-label="Row actions">
                            <MoreHorizontal className="h-4 w-4" />
                          </Button>
                        </DropdownMenuTrigger>
                        <DropdownMenuContent align="end">
                          <DropdownMenuItem
                            className="cursor-pointer"
                            disabled={app.status === "Shortlisted"}
                            onClick={() =>
                              shortlist.mutate(
                                { id: app.id, notifyStudent: true, forwardToCoordinator: true },
                                { onSuccess: () => toast.success("Shortlisted", { description: "Student notified · forwarded to coordinator." }) },
                              )
                            }
                          >
                            <Star className="h-4 w-4" /> Shortlist
                          </DropdownMenuItem>
                          <DropdownMenuItem
                            className="cursor-pointer"
                            disabled={app.status !== "Shortlisted"}
                            onClick={() => setRoundTarget(app.id)}
                          >
                            <CheckCircle2 className="h-4 w-4" /> Mark Round 1 Complete
                          </DropdownMenuItem>
                          <DropdownMenuSeparator />
                          <DropdownMenuItem
                            className="cursor-pointer text-destructive focus:text-destructive"
                            onClick={() => setRejectTarget({ id: app.id, name: app.studentName })}
                          >
                            <X className="h-4 w-4" /> Reject
                          </DropdownMenuItem>
                        </DropdownMenuContent>
                      </DropdownMenu>
                    </TableCell>
                  </TableRow>
                ))
              )}
            </TableBody>
          </Table>
        </div>
      </Card>

      {data && data.totalPages > 1 ? (
        <div className="shrink-0">
          <PaginationBar page={data.page} totalPages={data.totalPages} total={data.total} onPageChange={setPage} />
        </div>
      ) : null}

      {/* Single reject (30s undo) */}
      <RejectDialog
        open={!!rejectTarget}
        onOpenChange={(o) => !o && setRejectTarget(null)}
        onConfirm={(input) => {
          if (rejectTarget) {
            rejectWithUndo(rejectTarget.id, rejectTarget.name, input);
            setRejectTarget(null);
          }
        }}
      />

      {/* Bulk reject (immediate, no per-row undo) */}
      <RejectDialog
        open={bulkReject}
        onOpenChange={setBulkReject}
        count={selectedIds.length}
        loading={bulkRejectM.isPending}
        onConfirm={(input) =>
          bulkRejectM.mutate(
            { ids: selectedIds, input },
            {
              onSuccess: (r) => {
                toast.success(`${r.updated} rejected`);
                setSelected(new Set());
                setBulkReject(false);
              },
            },
          )
        }
      />

      {/* Round 1 */}
      <RoundDialog
        open={!!roundTarget}
        onOpenChange={(o) => !o && setRoundTarget(null)}
        loading={round.isPending}
        onConfirm={(input) => {
          if (roundTarget) {
            round.mutate(
              { id: roundTarget, input },
              { onSuccess: () => { toast.success("Round 1 marked complete"); setRoundTarget(null); } },
            );
          }
        }}
      />
    </div>
  );
}
