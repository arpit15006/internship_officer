"use client";

import { useState } from "react";
import { useDepartments } from "@/lib/queries/misc";
import { useRouter } from "next/navigation";
import { Search, MoreHorizontal, Star, X, CheckCircle2, FileText, RotateCcw } from "lucide-react";
import { toast } from "sonner";
import {
  APPLICATION_STATUSES,
  applicationStatusLabel,
  DEPARTMENTS,
  type Application,
  type ApplicationQuery,
  type ApplicationStatus,
} from "@icmp/shared";
import { StatusBadge } from "@/components/status-badge";
import { EmptyState } from "@/components/empty-state";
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
  useAllApplications,
  useBulkReject,
  useBulkShortlist,
  useShortlist,
  useInterviewComplete,
  useUndoReject,
  useBulkUndoReject,
} from "@/lib/queries/applications";
import { ConfirmDialog } from "@/components/confirm-dialog";
import { useRejectWithUndo } from "@/lib/use-reject-with-undo";
import { fmtDate, shortDept } from "@/lib/format";

const ALL = "__all__";

const DEPT_ITEMS: Record<string, string> = {
  [ALL]: "All departments",
  ...Object.fromEntries(DEPARTMENTS.map((d) => [d, d])),
};

/** Extra columns a stage page can add after the four compact ones. */
export type ExtraColumn =
  | "interviewDate"
  | "trainingStart"
  | "status"
  | "joiningDate"
  | "reportingVenue"
  | "joinedDate"
  | "rejectedDate"
  | "rejectedBy";

/** Closed by a rejection or termination: these can be undone, not rejected again. */
const UNDOABLE = new Set(["Rejected", "Rejected by Department", "Terminated"]);
/** Finished for good: no action applies. */
const CLOSED = new Set([...UNDOABLE, "Internship Completed"]);
const canShortlist = (a: Application) => a.status === "Applied";
const canRound1 = (a: Application) => a.status === "Interview Scheduled";
const canUndo = (a: Application) => UNDOABLE.has(a.status);
const canReject = (a: Application) => !CLOSED.has(a.status);

/** When the application last entered `status`, from its timeline. */
function enteredAt(app: Application, status: string): string | null {
  const hits = (app.timeline ?? []).filter((e) => e.currentStatus === status);
  return hits.length ? hits[hits.length - 1].at : null;
}

/** Who closed it: the Internship Cell, or the placement department. */
function rejectedBy(app: Application): string {
  if (app.status === "Rejected by Department") return `Department · ${shortDept(app.assignedDepartment) || "—"}`;
  if (app.status === "Terminated") {
    const entry = [...(app.timeline ?? [])].reverse().find((e) => e.currentStatus === "Terminated");
    return entry?.role === "coordinator" ? `Department · ${shortDept(app.assignedDepartment) || "—"}` : "Internship Cell";
  }
  return "Internship Cell";
}

const EXTRA_COLUMNS: Record<ExtraColumn, { label: string; cell: (app: Application) => React.ReactNode }> = {
  interviewDate: {
    label: "Interview",
    cell: (a) =>
      a.interviewDetails?.date ? (
        <div>
          <div>{fmtDate(a.interviewDetails.date)}</div>
          {a.interviewDetails.time ? <div className="text-xs text-muted-foreground">{a.interviewDetails.time}</div> : null}
        </div>
      ) : "—",
  },
  trainingStart: {
    label: "Training Start",
    cell: (a) => (a.trainingRecord?.startDate ? fmtDate(a.trainingRecord.startDate) : <span className="text-muted-foreground">Not started</span>),
  },
  status: { label: "Status", cell: (a) => <StatusBadge status={a.status} /> },
  // From the offer letter (Ready To Join form).
  joiningDate: {
    label: "Joining Date",
    cell: (a) =>
      a.joiningDetails?.startDate ? (
        <div>
          <div>{fmtDate(a.joiningDetails.startDate)}</div>
          {a.joiningDetails.joiningTime ? <div className="text-xs text-muted-foreground">{a.joiningDetails.joiningTime}</div> : null}
        </div>
      ) : "—",
  },
  reportingVenue: { label: "Reporting Venue", cell: (a) => a.joiningDetails?.reportingVenue || "—" },
  joinedDate: { label: "Joined On", cell: (a) => fmtDate(enteredAt(a, "Joined")) },
  rejectedDate: {
    label: "Rejected On",
    cell: (a) => fmtDate(a.status === "Rejected" ? a.rejection?.rejectedAt ?? enteredAt(a, a.status) : enteredAt(a, a.status)),
  },
  rejectedBy: { label: "Rejected By", cell: (a) => rejectedBy(a) },
};

export function ApplicationsTable({
  fixed,
  title,
  layout = "full",
  statuses,
  extraColumns = [],
  hidePostDept = false,
}: {
  /** Locked filters (e.g. status=Shortlisted for the Shortlisted page). */
  fixed?: Partial<ApplicationQuery>;
  title?: string;
  /**
   * Which columns to show:
   * - "applications": the Applications page (every status). Semester, CGPA
   *   and Attendance; the current status under the applied post, not a column;
   *   no Post Dept; no Min CGPA filter;
   * - "compact": the stage pages (Shortlisted, Training, Joined, Rejection).
   *   Only student, enrollment, applied post and post department;
   * - "full": every column.
   */
  layout?: "full" | "applications" | "compact";
  /**
   * Only applications in these statuses (Applications, Training, Joined,
   * Rejection pages). The status filter then offers just these.
   */
  statuses?: ApplicationStatus[];
  /** Stage-specific columns shown after Post Dept (e.g. interview date on Shortlisted). */
  extraColumns?: ExtraColumn[];
  /**
   * Leave out the Post Dept column and filter. The post department is picked
   * at Round 1, so on Shortlisted (before Round 1) it is always empty.
   */
  hidePostDept?: boolean;
}) {
  const router = useRouter();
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
  const [undoTarget, setUndoTarget] = useState<Application | null>(null);
  const undoReject = useUndoReject();
  const bulkUndo = useBulkUndoReject();
  const [bulkUndoOpen, setBulkUndoOpen] = useState(false);

  const query: Partial<ApplicationQuery> = {
    search: search || undefined,
    status: status === ALL ? undefined : (status as ApplicationStatus),
    department: department === ALL ? undefined : (department as (typeof DEPARTMENTS)[number]),
    gender: gender === ALL ? undefined : gender,
    cgpaMin: layout === "full" && cgpaMin ? Number(cgpaMin) : undefined,
    dateFrom: dateFrom || undefined,
    dateTo: dateTo || undefined,
    ...fixed,
  };
  // Every match in one scrolling list: no pages.
  const { data, isLoading } = useAllApplications(query);
  const isApps = layout === "applications";
  const isCompact = layout === "compact";
  const isFull = layout === "full";
  // checkbox + student + enrollment + post + post dept + actions, plus the optional ones
  const showPostDept = !isApps && !hidePostDept;
  const showScores = isFull || isApps; // CGPA + Attendance
  // checkbox + student + enrollment + post + actions, plus the optional ones
  const colCount =
    5 +
    (isCompact ? 0 : 2) + // student dept, applied
    (showPostDept ? 1 : 0) +
    (isApps ? 1 : 0) + // semester
    (showScores ? 2 : 0) +
    (isFull ? 1 : 0) + // status
    extraColumns.length;
  const statusOptions: readonly ApplicationStatus[] = statuses ?? APPLICATION_STATUSES;
  const statusItems: Record<string, string> = {
    [ALL]: "All statuses",
    ...Object.fromEntries(statusOptions.map((st) => [st, applicationStatusLabel(st)])),
  };

  const shortlist = useShortlist();
  const interviewComplete = useInterviewComplete();
  const bulkShortlist = useBulkShortlist();
  const bulkRejectM = useBulkReject();
  const { rejectWithUndo } = useRejectWithUndo();

  const items = (data?.items ?? []).filter((a) => !statuses || statuses.includes(a.status));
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
  // Bulk buttons act only on the selected rows they apply to.
  const selectedApps = items.filter((a) => selected.has(a.id));
  const shortlistIds = selectedApps.filter(canShortlist).map((a) => a.id);
  const rejectIds = selectedApps.filter(canReject).map((a) => a.id);
  const undoIds = selectedApps.filter(canUndo).map((a) => a.id);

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
              onChange={(e) => { setSearch(e.target.value); }}
              aria-label="Search applications"
            />
          </div>
          {!fixed?.status && statusOptions.length > 1 ? (
            <Select items={statusItems} value={status} onValueChange={(v) => { setStatus(v ?? ALL); }}>
              <SelectTrigger className="w-32 shrink-0" aria-label="Filter by status"><SelectValue /></SelectTrigger>
              <SelectContent className="w-60 max-w-[92vw]">
                <SelectItem value={ALL} className="whitespace-normal break-words">All statuses</SelectItem>
                {statusOptions.map((s) => <SelectItem key={s} value={s} className="whitespace-normal break-words leading-snug">{applicationStatusLabel(s)}</SelectItem>)}
              </SelectContent>
            </Select>
          ) : null}
          {!hidePostDept ? (
            <Select items={deptItems} value={department} onValueChange={(v) => { setDepartment(v ?? ALL); }}>
              <SelectTrigger className="w-44 shrink-0" aria-label="Filter by applied (post) department"><SelectValue /></SelectTrigger>
              <SelectContent className="max-h-80 w-[420px] max-w-[92vw] overflow-y-auto">
                <SelectItem value={ALL} className="whitespace-normal break-words">All post departments</SelectItem>
                {deptNames.map((d) => <SelectItem key={d} value={d} className="whitespace-normal break-words leading-snug">{d}</SelectItem>)}
              </SelectContent>
            </Select>
          ) : null}
          <Select items={{ [ALL]: "All genders", male: "Male", female: "Female", other: "Other" }} value={gender} onValueChange={(v) => { setGender(v ?? ALL); }}>
            <SelectTrigger className="w-32 shrink-0" aria-label="Filter by gender"><SelectValue /></SelectTrigger>
            <SelectContent>
              <SelectItem value={ALL}>All genders</SelectItem>
              <SelectItem value="male">Male</SelectItem>
              <SelectItem value="female">Female</SelectItem>
              <SelectItem value="other">Other</SelectItem>
            </SelectContent>
          </Select>
          {isFull ? (
            <Input
              type="number" step="0.1" min={0} max={10}
              placeholder="Min CGPA"
              className="w-24 shrink-0"
              value={cgpaMin}
              onChange={(e) => { setCgpaMin(e.target.value); }}
              aria-label="Minimum CGPA"
            />
          ) : null}
          <div className="flex items-center gap-1 shrink-0">
            <span className="text-[11px] text-muted-foreground whitespace-nowrap">From</span>
            <DatePicker className="w-[115px] shrink-0" value={dateFrom} onChange={(val) => { setDateFrom(val); }} />
          </div>
          <div className="flex items-center gap-1 shrink-0">
            <span className="text-[11px] text-muted-foreground whitespace-nowrap">To</span>
            <DatePicker className="w-[115px] shrink-0" value={dateTo} onChange={(val) => { setDateTo(val); }} />
          </div>
        </div>
      </Card>

      {selectedIds.length > 0 ? (
        <div className="flex shrink-0 flex-wrap items-center gap-2 rounded-[var(--radius)] border border-border bg-accent/40 px-4 py-2.5">
          <span className="text-sm font-medium">{selectedIds.length} selected</span>
          <div className="ml-auto flex gap-2">
            {shortlistIds.length ? (
              <Button
                size="sm" variant="outline" className="cursor-pointer"
                onClick={() =>
                  bulkShortlist.mutate(shortlistIds, {
                    onSuccess: (r) => { toast.success(`${r.updated} shortlisted`); setSelected(new Set()); },
                  })
                }
              >
                <Star className="h-4 w-4" /> Shortlist{shortlistIds.length < selectedIds.length ? ` (${shortlistIds.length})` : ""}
              </Button>
            ) : null}
            {undoIds.length ? (
              <Button size="sm" variant="outline" className="cursor-pointer" onClick={() => setBulkUndoOpen(true)}>
                <RotateCcw className="h-4 w-4" /> Undo rejection{undoIds.length < selectedIds.length ? ` (${undoIds.length})` : ""}
              </Button>
            ) : null}
            {rejectIds.length ? (
              <Button size="sm" variant="outline" className="cursor-pointer text-destructive" onClick={() => setBulkReject(true)}>
                <X className="h-4 w-4" /> Reject{rejectIds.length < selectedIds.length ? ` (${rejectIds.length})` : ""}
              </Button>
            ) : null}
          </div>
        </div>
      ) : null}

      <Card className="flex min-h-0 flex-1 flex-col overflow-hidden p-0">
        <div className="min-h-0 flex-1 overflow-auto [scrollbar-gutter:stable] [&_[data-slot=table-container]]:overflow-visible">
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
                {!isCompact ? <TableHead>Student Dept</TableHead> : null}
                {showPostDept ? <TableHead>Post Dept</TableHead> : null}
                {isApps ? <TableHead className="text-right">Semester</TableHead> : null}
                {showScores ? (
                  <>
                    <TableHead className="text-right">CGPA</TableHead>
                    <TableHead className="text-right">Attendance</TableHead>
                  </>
                ) : null}
                {isFull ? <TableHead>Status</TableHead> : null}
                {extraColumns.map((c) => <TableHead key={c} className="whitespace-nowrap">{EXTRA_COLUMNS[c].label}</TableHead>)}
                {!isCompact ? <TableHead>Applied</TableHead> : null}
                <TableHead className="w-12" />
              </TableRow>
            </TableHeader>
            <TableBody>
              {isLoading ? (
                Array.from({ length: 6 }).map((_, i) => (
                  <TableRow key={i}><TableCell colSpan={colCount}><Skeleton className="h-6 w-full" /></TableCell></TableRow>
                ))
              ) : items.length === 0 ? (
                <TableRow>
                  <TableCell colSpan={colCount} className="p-0">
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
                      {!isCompact && app.gender ? <div className="text-xs text-muted-foreground capitalize">{app.gender}</div> : null}
                    </TableCell>
                    <TableCell className="font-mono text-xs text-muted-foreground">{app.enrollmentNumber}</TableCell>
                    <TableCell className="whitespace-nowrap text-foreground">
                      <div>{app.advertisementTitle || "—"}</div>
                      {/* The Applications page lists every stage and has no Status column. */}
                      {isApps ? <div className="text-xs text-muted-foreground">{applicationStatusLabel(app.status)}</div> : null}
                    </TableCell>
                    {!isCompact ? (
                      <TableCell className="whitespace-nowrap text-muted-foreground" title={app.department || undefined}>{shortDept(app.department) || "—"}</TableCell>
                    ) : null}
                    {showPostDept ? (
                      <TableCell className="whitespace-nowrap text-muted-foreground" title={app.postDepartment || undefined}>{shortDept(app.postDepartment) || "—"}</TableCell>
                    ) : null}
                    {isApps ? <TableCell className="text-right tabular-nums">{app.semester ?? "—"}</TableCell> : null}
                    {showScores ? (
                      <>
                        <TableCell className="text-right tabular-nums">{app.cgpa.toFixed(2)}</TableCell>
                        <TableCell className="text-right tabular-nums">{app.attendance}%</TableCell>
                      </>
                    ) : null}
                    {isFull ? <TableCell><StatusBadge status={app.status} /></TableCell> : null}
                    {extraColumns.map((c) => (
                      <TableCell key={c} className="whitespace-nowrap">{EXTRA_COLUMNS[c].cell(app)}</TableCell>
                    ))}
                    {!isCompact ? <TableCell className="text-muted-foreground">{fmtDate(app.appliedDate)}</TableCell> : null}
                    <TableCell onClick={(e) => e.stopPropagation()}>
                      <DropdownMenu>
                        <DropdownMenuTrigger asChild>
                          <Button variant="ghost" size="icon" className="h-8 w-8 cursor-pointer" aria-label="Row actions">
                            <MoreHorizontal className="h-4 w-4" />
                          </Button>
                        </DropdownMenuTrigger>
                        {/* Only the actions that apply to this application's stage. */}
                        <DropdownMenuContent align="end">
                          {canShortlist(app) ? (
                            <DropdownMenuItem className="cursor-pointer" onClick={() => setShortlistTarget(app.id)}>
                              <Star className="h-4 w-4" /> Shortlist
                            </DropdownMenuItem>
                          ) : null}
                          {canRound1(app) ? (
                            <DropdownMenuItem className="cursor-pointer" onClick={() => setInterviewTarget(app.id)}>
                              <CheckCircle2 className="h-4 w-4" /> Round 1
                            </DropdownMenuItem>
                          ) : null}
                          {canUndo(app) ? (
                            <DropdownMenuItem className="cursor-pointer" onClick={() => setUndoTarget(app)}>
                              <RotateCcw className="h-4 w-4" /> Undo rejection
                            </DropdownMenuItem>
                          ) : null}
                          {canReject(app) ? (
                            <>
                              {canShortlist(app) || canRound1(app) ? <DropdownMenuSeparator /> : null}
                              <DropdownMenuItem
                                className="cursor-pointer text-destructive focus:text-destructive"
                                onClick={() => setRejectTarget({ id: app.id, name: app.studentName })}
                              >
                                <X className="h-4 w-4" /> Reject
                              </DropdownMenuItem>
                            </>
                          ) : null}
                          {!canShortlist(app) && !canRound1(app) && !canUndo(app) && !canReject(app) ? (
                            <DropdownMenuItem disabled>No actions at this stage</DropdownMenuItem>
                          ) : null}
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

      {data ? (
        <p className="shrink-0 px-1 text-sm text-muted-foreground">
          {items.length} record{items.length === 1 ? "" : "s"}
        </p>
      ) : null}

      {/* Bulk undo: every selected rejected / terminated application back to Shortlisted */}
      <ConfirmDialog
        open={bulkUndoOpen}
        onOpenChange={setBulkUndoOpen}
        title={`Undo rejection for ${undoIds.length} application${undoIds.length === 1 ? "" : "s"}?`}
        description="Each goes back to Shortlisted with its earlier interview date, if it had one. Department rejections and terminations restart from Round 1. The students are not notified."
        confirmLabel="Undo rejection"
        loading={bulkUndo.isPending}
        onConfirm={() =>
          bulkUndo.mutate(undoIds, {
            onSuccess: (r) => {
              toast.success(`${r.updated} moved back to Shortlisted`);
              setSelected(new Set());
              setBulkUndoOpen(false);
            },
            onError: (e) => toast.error(e instanceof Error ? e.message : "Could not undo"),
          })
        }
      />

      {/* Undo a committed rejection: back to Shortlisted */}
      <ConfirmDialog
        open={!!undoTarget}
        onOpenChange={(o) => !o && setUndoTarget(null)}
        title={`Undo rejection for ${undoTarget?.studentName ?? "this student"}?`}
        description={
          (undoTarget?.interviewDetails?.date
            ? `They go back to Shortlisted with the earlier interview on ${fmtDate(undoTarget.interviewDetails.date)}${undoTarget.interviewDetails.time ? ` at ${undoTarget.interviewDetails.time}` : ""}.`
            : "They go back to Shortlisted without an interview date (none was scheduled before they were rejected).") +
          (undoTarget && undoTarget.status !== "Rejected"
            ? " Round 1 and the department training start again from there."
            : " Round 1 can be done from there.") +
          " The student is not notified."
        }
        confirmLabel="Undo rejection"
        loading={undoReject.isPending}
        onConfirm={() => {
          if (!undoTarget) return;
          const name = undoTarget.studentName;
          undoReject.mutate(undoTarget.id, {
            onSuccess: () => {
              toast.success(`${name} is back in Shortlisted`);
              setUndoTarget(null);
            },
            onError: (e) => toast.error(e instanceof Error ? e.message : "Could not undo"),
          });
        }}
      />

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
        count={rejectIds.length}
        loading={bulkRejectM.isPending}
        onConfirm={(input) =>
          bulkRejectM.mutate(
            { ids: rejectIds, input },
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
        loading={interviewComplete.isPending}
        onConfirm={(input) => {
          if (interviewTarget) {
            interviewComplete.mutate(
              { id: interviewTarget, input },
              { onSuccess: () => { toast.success("Round 1 complete"); setInterviewTarget(null); } },
            );
          }
        }}
      />
    </div>
  );
}
