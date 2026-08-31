"use client";

import { useState } from "react";
import { useDepartments } from "@/lib/queries/misc";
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
import {
  Pagination,
  PaginationContent,
  PaginationItem,
  PaginationNext,
  PaginationPrevious,
} from "@/components/ui/pagination";
import { RejectDialog } from "@/components/applications/reject-dialog";
import { ShortlistDialog } from "@/components/applications/shortlist-dialog";
import { InterviewDialog } from "@/components/applications/interview-dialog";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { DatePicker } from "@/components/ui/date-picker";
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
  useShortlist,
  useInterviewComplete,
} from "@/lib/queries/applications";
import { useRejectWithUndo } from "@/lib/use-reject-with-undo";
import { fmtDate } from "@/lib/format";

const ALL = "__all__";

const STATUS_ITEMS: Record<string, string> = {
  [ALL]: "All statuses",
  ...Object.fromEntries(APPLICATION_STATUSES.map((s) => [s, s])),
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
  const [gender, setGender] = useState<string>(ALL);
  const { data: deptData } = useDepartments();
  const deptNames = deptData?.length ? deptData.map((d) => d.name) : [...DEPARTMENTS];
  const deptItems: Record<string, string> = { [ALL]: "All departments", ...Object.fromEntries(deptNames.map((d) => [d, d])) };
  const [cgpaMin, setCgpaMin] = useState("");
  const [dateFrom, setDateFrom] = useState("");
  const [dateTo, setDateTo] = useState("");
  const [selected, setSelected] = useState<Set<string>>(new Set());

  const [rejectTarget, setRejectTarget] = useState<{ id: string; name: string } | null>(null);
  const [bulkReject, setBulkReject] = useState(false);
  const [shortlistTarget, setShortlistTarget] = useState<string | null>(null);
  const [interviewTarget, setInterviewTarget] = useState<string | null>(null);

  const { data, isLoading } = useApplications({
    page,
    limit: 10,
    search: search || undefined,
    status: status === ALL ? undefined : (status as ApplicationStatus),
    department: department === ALL ? undefined : (department as (typeof DEPARTMENTS)[number]),
    gender: gender === ALL ? undefined : gender,
    cgpaMin: cgpaMin ? Number(cgpaMin) : undefined,
    dateFrom: dateFrom || undefined,
    dateTo: dateTo || undefined,
    ...fixed,
  });

  const shortlist = useShortlist();
  const interviewComplete = useInterviewComplete();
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
        <div className="flex flex-col gap-2 sm:flex-row sm:items-center overflow-x-auto pb-1.5 scrollbar-none w-full">
          <div className="relative min-w-[120px] flex-1">
            <Search className="absolute left-2.5 top-1/2 h-3.5 w-3.5 -translate-y-1/2 text-muted-foreground" />
            <Input
              placeholder="Search…"
              className="pl-8"
              value={search}
              onChange={(e) => { setSearch(e.target.value); setPage(1); }}
              aria-label="Search applications"
            />
          </div>
          {!fixed?.status ? (
            <Select items={STATUS_ITEMS} value={status} onValueChange={(v) => { setStatus(v ?? ALL); setPage(1); }}>
              <SelectTrigger className="w-32 shrink-0" aria-label="Filter by status"><SelectValue /></SelectTrigger>
              <SelectContent className="w-60 max-w-[92vw]">
                <SelectItem value={ALL} className="whitespace-normal break-words">All statuses</SelectItem>
                {APPLICATION_STATUSES.map((s) => <SelectItem key={s} value={s} className="whitespace-normal break-words leading-snug">{s}</SelectItem>)}
              </SelectContent>
            </Select>
          ) : null}
          <Select items={deptItems} value={department} onValueChange={(v) => { setDepartment(v ?? ALL); setPage(1); }}>
            <SelectTrigger className="w-44 shrink-0" aria-label="Filter by applied (post) department"><SelectValue /></SelectTrigger>
            <SelectContent className="max-h-80 w-[420px] max-w-[92vw] overflow-y-auto">
              <SelectItem value={ALL} className="whitespace-normal break-words">All post departments</SelectItem>
              {deptNames.map((d) => <SelectItem key={d} value={d} className="whitespace-normal break-words leading-snug">{d}</SelectItem>)}
            </SelectContent>
          </Select>
          <Select items={{ [ALL]: "All genders", male: "Male", female: "Female", other: "Other" }} value={gender} onValueChange={(v) => { setGender(v ?? ALL); setPage(1); }}>
            <SelectTrigger className="w-32 shrink-0" aria-label="Filter by gender"><SelectValue /></SelectTrigger>
            <SelectContent>
              <SelectItem value={ALL}>All genders</SelectItem>
              <SelectItem value="male">Male</SelectItem>
              <SelectItem value="female">Female</SelectItem>
              <SelectItem value="other">Other</SelectItem>
            </SelectContent>
          </Select>
          <Input
            type="number" step="0.1" min={0} max={10}
            placeholder="Min CGPA"
            className="w-24 shrink-0"
            value={cgpaMin}
            onChange={(e) => { setCgpaMin(e.target.value); setPage(1); }}
            aria-label="Minimum CGPA"
          />
          <div className="flex items-center gap-1 shrink-0">
            <span className="text-[11px] text-muted-foreground whitespace-nowrap">From</span>
            <DatePicker className="w-[115px] shrink-0" value={dateFrom} onChange={(val) => { setDateFrom(val); setPage(1); }} />
          </div>
          <div className="flex items-center gap-1 shrink-0">
            <span className="text-[11px] text-muted-foreground whitespace-nowrap">To</span>
            <DatePicker className="w-[115px] shrink-0" value={dateTo} onChange={(val) => { setDateTo(val); setPage(1); }} />
          </div>
        </div>
      </Card>

      {selectedIds.length > 0 ? (
        <div className="flex shrink-0 flex-wrap items-center gap-2 rounded-[var(--radius)] border border-border bg-accent/40 px-4 py-2.5">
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
        <div className="min-h-0 flex-1 overflow-auto [scrollbar-gutter:stable]">
          <div className="min-w-max">
          <Table>
            <TableHeader className="sticky top-0 z-10 bg-card">
              <TableRow>
                <TableHead className="w-10">
                  <Checkbox checked={allSelected} onCheckedChange={toggleAll} aria-label="Select all" />
                </TableHead>
                <TableHead>Student</TableHead>
                <TableHead>Enrollment</TableHead>
                <TableHead>Applied Post</TableHead>
                <TableHead>Student Dept</TableHead>
                <TableHead>Post Dept</TableHead>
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
                  <TableRow key={i}><TableCell colSpan={11}><Skeleton className="h-6 w-full" /></TableCell></TableRow>
                ))
              ) : items.length === 0 ? (
                <TableRow>
                  <TableCell colSpan={11} className="p-0">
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
                    <TableCell>
                      <div className="font-medium text-foreground">{app.studentName}</div>
                      {app.gender ? <div className="text-xs text-muted-foreground capitalize">{app.gender}</div> : null}
                    </TableCell>
                    <TableCell className="font-mono text-xs text-muted-foreground">{app.enrollmentNumber}</TableCell>
                    <TableCell className="whitespace-nowrap text-foreground">{app.advertisementTitle || "—"}</TableCell>
                    <TableCell className="whitespace-nowrap text-muted-foreground">{app.department || "—"}</TableCell>
                    <TableCell className="whitespace-nowrap text-muted-foreground">{app.postDepartment || "—"}</TableCell>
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
                            disabled={app.status !== "Applied"}
                            onClick={() => setShortlistTarget(app.id)}
                          >
                            <Star className="h-4 w-4" /> Shortlist
                          </DropdownMenuItem>
                          <DropdownMenuItem
                            className="cursor-pointer"
                            disabled={app.status !== "Interview Scheduled"}
                            onClick={() => setInterviewTarget(app.id)}
                          >
                            <CheckCircle2 className="h-4 w-4" /> Complete Interview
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
        </div>
      </Card>

      {data && data.totalPages > 1 ? (
        <div className="shrink-0 flex items-center justify-between gap-4 px-1 py-2">
          <p className="text-sm text-muted-foreground">
            {data.total} record{data.total === 1 ? "" : "s"} · Page {data.page} of {data.totalPages}
          </p>
          <Pagination className="mx-0 w-auto">
            <PaginationContent>
              <PaginationItem>
                <PaginationPrevious
                  href="#"
                  onClick={(e) => {
                    e.preventDefault();
                    if (data.page > 1) setPage(data.page - 1);
                  }}
                  className={data.page <= 1 ? "pointer-events-none opacity-50" : "cursor-pointer"}
                />
              </PaginationItem>
              <PaginationItem>
                <PaginationNext
                  href="#"
                  onClick={(e) => {
                    e.preventDefault();
                    if (data.page < data.totalPages) setPage(data.page + 1);
                  }}
                  className={data.page >= data.totalPages ? "pointer-events-none opacity-50" : "cursor-pointer"}
                />
              </PaginationItem>
            </PaginationContent>
          </Pagination>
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
      <ShortlistDialog
        open={!!shortlistTarget}
        onOpenChange={(o) => !o && setShortlistTarget(null)}
        loading={shortlist.isPending}
        advertisementId={items.find(x => x.id === shortlistTarget)?.advertisementId}
        onConfirm={(input) => {
          if (shortlistTarget) {
            shortlist.mutate(
              { id: shortlistTarget, input },
              { onSuccess: () => { toast.success("Interview Scheduled"); setShortlistTarget(null); } },
            );
          }
        }}
      />
      <InterviewDialog
        open={!!interviewTarget}
        onOpenChange={(o) => !o && setInterviewTarget(null)}
        advertisementId={items.find((a) => a.id === interviewTarget)?.advertisementId}
        loading={interviewComplete.isPending}
        onConfirm={(input) => {
          if (interviewTarget) {
            interviewComplete.mutate(
              { id: interviewTarget, input },
              { onSuccess: () => { toast.success("Interview marked complete"); setInterviewTarget(null); } },
            );
          }
        }}
      />
    </div>
  );
}
