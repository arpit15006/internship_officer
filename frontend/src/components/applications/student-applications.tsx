"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";
import { ChevronRight, ExternalLink, MoreVertical, RotateCcw, X } from "lucide-react";
import { toast } from "sonner";
import type { Application } from "@icmp/shared";
import { Card } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Collapsible, CollapsibleContent, CollapsibleTrigger } from "@/components/ui/collapsible";
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuSeparator,
  DropdownMenuTrigger,
} from "@/components/ui/dropdown-menu";
import { StatusBadge } from "@/components/status-badge";
import { ConfirmDialog } from "@/components/confirm-dialog";
import { RejectDialog } from "@/components/applications/reject-dialog";
import { ApplicationDetailCards, hasDetailCards } from "@/components/applications/application-detail-cards";
import { useUndoReject } from "@/lib/queries/applications";
import { useRejectWithUndo } from "@/lib/use-reject-with-undo";
import { fmtDate } from "@/lib/format";

/** Closed by a rejection or termination: can be undone, not rejected again. */
const UNDOABLE = new Set(["Rejected", "Rejected by Department", "Terminated"]);
/** Same rule as the Reject button on the application page (a joined internship is terminated, not rejected). */
const NOT_REJECTABLE = new Set([...UNDOABLE, "Joined", "Internship Completed"]);
const canUndo = (a: Application) => UNDOABLE.has(a.status);
const canReject = (a: Application) => !NOT_REJECTABLE.has(a.status);

/** When the application reached its current status (its latest timeline entry for it). */
function statusSince(app: Application): string | null {
  const entries = app.timeline ?? [];
  const hits = entries.filter((e) => e.currentStatus === app.status);
  if (hits.length) return hits[hits.length - 1].at;
  const latest = [...entries].sort((a, b) => (a.at < b.at ? 1 : -1))[0];
  return latest?.at ?? app.updatedAt ?? app.appliedDate ?? null;
}

/**
 * Every application of one student on the application page, so an officer
 * sees all the posts a student applied to in one place. The application that
 * is open comes first and starts expanded; the others follow, newest first.
 * A row shows the post, its department, the status and when that status was
 * set without expanding; expanding shows that application's stage cards.
 */
export function StudentApplications({ current, others }: { current: Application; others: Application[] }) {
  const router = useRouter();
  const rows = [current, ...others];
  const { rejectWithUndo } = useRejectWithUndo();
  const undoReject = useUndoReject();
  const [rejectTarget, setRejectTarget] = useState<Application | null>(null);
  const [undoTarget, setUndoTarget] = useState<Application | null>(null);

  return (
    <Card className="gap-0 overflow-hidden p-0">
      <div className="flex items-center justify-between border-b border-border px-4 py-3 sm:px-6">
        <h2 className="text-sm font-semibold">Applications</h2>
        <Badge variant="secondary" className="tabular-nums">{rows.length}</Badge>
      </div>

      <div className="divide-y divide-border">
        {rows.map((app, index) => {
          const isCurrent = app.id === current.id;
          const since = statusSince(app);
          const dept = app.postDepartment || app.assignedDepartment || "";
          return (
            <div key={app.id}>
              {/* Separates the open application from the student's other ones. */}
              {index === 1 ? (
                <div className="flex items-center justify-between border-b border-border bg-muted/40 px-4 py-2 sm:px-6">
                  <span className="text-xs font-semibold uppercase tracking-wider text-muted-foreground">Other Applications</span>
                  <span className="text-xs text-muted-foreground tabular-nums">{others.length}</span>
                </div>
              ) : null}
              <Collapsible defaultOpen={isCurrent}>
                <div className={`flex items-center gap-2 px-4 py-3 sm:px-6 ${isCurrent ? "bg-primary/5" : ""}`}>
                  <CollapsibleTrigger
                    className="group flex min-w-0 flex-1 cursor-pointer items-center gap-3 text-left focus-visible:outline-none"
                    aria-label={`Show details of ${app.advertisementTitle}`}
                  >
                    <ChevronRight className="h-4 w-4 shrink-0 text-muted-foreground transition-transform group-data-[panel-open]:rotate-90" />
                    {/* Two lines so long post and department names fit: post +
                        department on the left, status + the date it was set on the right. */}
                    <div className="min-w-0 flex-1">
                      <div className="flex min-w-0 items-center gap-2">
                        <span className="truncate text-sm font-medium" title={app.advertisementTitle}>{app.advertisementTitle}</span>
                        {isCurrent ? (
                          <Badge variant="outline" className="shrink-0 text-[10px] uppercase">Viewing</Badge>
                        ) : null}
                      </div>
                      <p className="mt-0.5 truncate text-xs text-muted-foreground" title={dept || undefined}>
                        {dept || "Post department not assigned yet"}
                      </p>
                    </div>
                    <div className="flex shrink-0 flex-col items-end gap-1">
                      <StatusBadge status={app.status} />
                      {since ? <span className="text-xs text-muted-foreground tabular-nums">{fmtDate(since)}</span> : null}
                    </div>
                  </CollapsibleTrigger>

                  <DropdownMenu>
                    <DropdownMenuTrigger asChild>
                      <Button variant="ghost" size="icon" className="h-8 w-8 shrink-0 cursor-pointer" aria-label={`Actions for ${app.advertisementTitle}`}>
                        <MoreVertical className="h-4 w-4" />
                      </Button>
                    </DropdownMenuTrigger>
                    <DropdownMenuContent align="end">
                      {!isCurrent ? (
                        <>
                          <DropdownMenuItem className="cursor-pointer" onClick={() => router.push(`/applications/${app.id}`)}>
                            <ExternalLink className="h-4 w-4" /> Open application
                          </DropdownMenuItem>
                          {canReject(app) || canUndo(app) ? <DropdownMenuSeparator /> : null}
                        </>
                      ) : null}
                      {canReject(app) ? (
                        <DropdownMenuItem
                          className="cursor-pointer text-destructive focus:text-destructive"
                          onClick={() => setRejectTarget(app)}
                        >
                          <X className="h-4 w-4" /> Reject
                        </DropdownMenuItem>
                      ) : null}
                      {canUndo(app) ? (
                        <DropdownMenuItem className="cursor-pointer" onClick={() => setUndoTarget(app)}>
                          <RotateCcw className="h-4 w-4" /> Undo rejection
                        </DropdownMenuItem>
                      ) : null}
                      {isCurrent && !canReject(app) && !canUndo(app) ? (
                        <DropdownMenuItem disabled>No actions at this stage</DropdownMenuItem>
                      ) : null}
                    </DropdownMenuContent>
                  </DropdownMenu>
                </div>

                <CollapsibleContent>
                  <div className="space-y-4 border-t border-border bg-muted/30 px-4 py-4 sm:px-6">
                    {hasDetailCards(app) ? (
                      <ApplicationDetailCards app={app} />
                    ) : (
                      <p className="text-sm text-muted-foreground">
                        Applied on {fmtDate(app.appliedDate)}. No interview, training or joining details yet.
                      </p>
                    )}
                  </div>
                </CollapsibleContent>
              </Collapsible>
            </div>
          );
        })}
      </div>

      <RejectDialog
        open={!!rejectTarget}
        onOpenChange={(o) => !o && setRejectTarget(null)}
        onConfirm={(input) => {
          if (!rejectTarget) return;
          rejectWithUndo(rejectTarget.id, rejectTarget.studentName, input);
          setRejectTarget(null);
        }}
      />

      <ConfirmDialog
        open={!!undoTarget}
        onOpenChange={(o) => !o && setUndoTarget(null)}
        title={`Undo rejection for ${undoTarget?.advertisementTitle ?? "this application"}?`}
        description={
          (undoTarget?.interviewDetails?.date
            ? `It goes back to Shortlisted with the earlier interview on ${fmtDate(undoTarget.interviewDetails.date)}${undoTarget.interviewDetails.time ? ` at ${undoTarget.interviewDetails.time}` : ""}.`
            : "It goes back to Shortlisted without an interview date (none was scheduled before it was rejected).") +
          (undoTarget && undoTarget.status !== "Rejected"
            ? " Round 1 and the department training start again from there."
            : " Round 1 can be done from there.") +
          " The student is not notified."
        }
        confirmLabel="Undo rejection"
        loading={undoReject.isPending}
        onConfirm={() => {
          if (!undoTarget) return;
          const title = undoTarget.advertisementTitle;
          undoReject.mutate(undoTarget.id, {
            onSuccess: () => {
              toast.success(`${title} is back in Shortlisted`);
              setUndoTarget(null);
            },
            onError: (e) => toast.error(e instanceof Error ? e.message : "Could not undo"),
          });
        }}
      />
    </Card>
  );
}
