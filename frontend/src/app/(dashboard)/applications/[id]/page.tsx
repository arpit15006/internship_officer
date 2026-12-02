"use client";

import { use, useState } from "react";
import Link from "next/link";
import { ArrowLeft, Star, X, CheckCircle2, FileDown } from "lucide-react";
import { toast } from "sonner";
import { PageHeader } from "@/components/page-header";
import { StatusBadge } from "@/components/status-badge";
import { Timeline } from "@/components/applications/timeline";
import { ApplicationDetailCards, Field } from "@/components/applications/application-detail-cards";
import { StudentApplications } from "@/components/applications/student-applications";
import { RejectDialog } from "@/components/applications/reject-dialog";
import { ShortlistDialog } from "@/components/applications/shortlist-dialog";
import { InterviewDialog } from "@/components/applications/interview-dialog";
import { JoiningDialog } from "@/components/applications/joining-dialog";
import {
  Dialog, DialogContent, DialogDescription, DialogFooter, DialogHeader, DialogTitle,
} from "@/components/ui/dialog";
import { Textarea } from "@/components/ui/textarea";
import { Label } from "@/components/ui/label";
import { Button } from "@/components/ui/button";
import { Card } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import { Skeleton } from "@/components/ui/skeleton";
import { Avatar, AvatarFallback } from "@/components/ui/avatar";
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from "@/components/ui/table";
import {
  useApplication,
  useShortlist,
  useInterviewComplete,
  useReadyToJoin,
  useMarkJoined,
  useTerminate,
  useCompleteInternship,
} from "@/lib/queries/applications";
import { useRejectWithUndo } from "@/lib/use-reject-with-undo";
import { apiUrl } from "@/lib/api";
import { fmtDate, fmtDateTime, initials } from "@/lib/format";

/** Audit actions in the same Round 1 / Round 2 language as the timeline. */
const AUDIT_LABELS: Record<string, string> = {
  APPLICATION_SUBMITTED: "Application submitted",
  APPLICATION_WITHDRAWN: "Application withdrawn",
  INTERVIEW_SCHEDULED: "Interview scheduled",
  INTERVIEW_COMPLETED: "Round 1 complete",
  TRAINING_STARTED: "Round 2 — training started",
  SCHEDULE_UPDATED: "Round 2 — training schedule updated",
  EVALUATION_SUBMITTED: "Round 2 — evaluation submitted",
  ATTENDANCE_GENERATED: "Round 2 — attendance form generated",
  TRAINING_COMPLETED: "Round 2 — training completed",
  READY_TO_JOIN: "Ready to join (offer letter issued)",
  APPLICATION_JOINED: "Joined",
  APPLICATION_INTERNSHIP_COMPLETED: "Internship completed",
  APPLICATION_REJECTED: "Rejected",
  APPLICATION_REJECTED_BY_DEPARTMENT: "Rejected by department",
  APPLICATION_TERMINATED: "Terminated",
  APPLICATION_REJECTION_UNDONE: "Rejection undone",
};
const auditLabel = (action: string) => AUDIT_LABELS[action] ?? action.replaceAll("_", " ").toLowerCase();

export default function ApplicationDetailPage({
  params,
}: {
  params: Promise<{ id: string }>;
}) {
  const { id } = use(params);
  const { data: app, isLoading } = useApplication(id);
  const shortlist = useShortlist();
  const interviewComplete = useInterviewComplete();
  const readyToJoin = useReadyToJoin();
  const markJoined = useMarkJoined();
  const terminate = useTerminate();
  const { rejectWithUndo } = useRejectWithUndo();
  const [rejectOpen, setRejectOpen] = useState(false);
  const [shortlistOpen, setShortlistOpen] = useState(false);
  const [interviewOpen, setInterviewOpen] = useState(false);
  const [joiningOpen, setJoiningOpen] = useState(false);
  const [terminateOpen, setTerminateOpen] = useState(false);
  const [terminateReason, setTerminateReason] = useState("");
  const completeInternship = useCompleteInternship();
  const [completeOpen, setCompleteOpen] = useState(false);
  const [completeRemarks, setCompleteRemarks] = useState("");

  if (isLoading) {
    return <div className="space-y-4"><Skeleton className="h-10 w-64" /><Skeleton className="h-96 w-full" /></div>;
  }
  if (!app) return <p className="text-sm text-muted-foreground">Application not found.</p>;
  // The same student's other applications (other posts); [] when this is the only one.
  const otherApplications = app.otherApplications ?? [];

  return (
    <>
      <Button asChild variant="ghost" size="sm" className="cursor-pointer -ml-2 w-fit">
        <Link href="/applications"><ArrowLeft className="h-4 w-4" /> Back</Link>
      </Button>

      <PageHeader
        title={app.studentName}
        description={`${app.enrollmentNumber} · ${app.department}`}
        actions={
          <div className="flex flex-wrap items-center gap-2">
            {app.resume ? (
              <Button asChild variant="outline" className="cursor-pointer">
                <a href={apiUrl(`/applications/${app.id}/resume`)} target="_blank" rel="noreferrer">
                  <FileDown className="h-4 w-4" /> Resume
                </a>
              </Button>
            ) : null}
            <Button
              className="cursor-pointer"
              disabled={app.status !== "Applied"}
              onClick={() => setShortlistOpen(true)}
            >
              <Star className="h-4 w-4" /> Shortlist
            </Button>
            <Button
              variant="outline"
              className="cursor-pointer"
              disabled={app.status !== "Interview Scheduled"}
              onClick={() => setInterviewOpen(true)}
            >
              <CheckCircle2 className="h-4 w-4" /> Round 1
            </Button>
            <Button
              className="cursor-pointer bg-emerald-600 hover:bg-emerald-700 text-white border-none"
              disabled={app.status !== "Training Completed"}
              onClick={() => setJoiningOpen(true)}
            >
              <CheckCircle2 className="h-4 w-4" /> Ready To Join
            </Button>
            {app.status === "Ready To Join" ? (
              <Button
                className="cursor-pointer bg-emerald-600 hover:bg-emerald-700 text-white border-none"
                disabled={markJoined.isPending}
                onClick={() =>
                  markJoined.mutate(app.id, {
                    onSuccess: () => toast.success("Student marked as joined"),
                    onError: (e) => toast.error(e instanceof Error ? e.message : "Failed"),
                  })
                }
              >
                <CheckCircle2 className="h-4 w-4" /> Mark Joined
              </Button>
            ) : null}
            {app.status === "Joined" ? (
              <>
                {/* Internship running: Complete (with remarks) replaces Reject. */}
                <Button
                  className="cursor-pointer bg-emerald-600 hover:bg-emerald-700 text-white border-none"
                  onClick={() => setCompleteOpen(true)}
                >
                  <CheckCircle2 className="h-4 w-4" /> Complete Internship
                </Button>
                <Button
                  variant="outline"
                  className="cursor-pointer text-destructive"
                  onClick={() => setTerminateOpen(true)}
                >
                  <X className="h-4 w-4" /> Terminate
                </Button>
              </>
            ) : null}
            {!["Joined", "Internship Completed", "Terminated", "Rejected", "Rejected by Department"].includes(app.status) ? (
              <Button variant="outline" className="cursor-pointer text-destructive" onClick={() => setRejectOpen(true)}>
                <X className="h-4 w-4" /> Reject
              </Button>
            ) : null}
          </div>
        }
      />

      <div className="flex items-center gap-3">
        <Avatar className="h-12 w-12">
          <AvatarFallback className="bg-primary text-primary-foreground">{initials(app.studentName)}</AvatarFallback>
        </Avatar>
        <StatusBadge status={app.status} />
      </div>

      <div className="grid grid-cols-1 gap-4 lg:grid-cols-3">
        <div className="space-y-4 lg:col-span-2">
          {/* Applied to more than one post: every application in one place,
              this one first and open, each with its own stage cards. */}
          {otherApplications.length ? <StudentApplications current={app} others={otherApplications} /> : null}

          <Card className="p-6">
            <h2 className="mb-4 text-sm font-semibold">Student Profile</h2>
            <div className="grid grid-cols-2 gap-4 sm:grid-cols-3">
              <Field label="Email" value={app.email} />
              <Field label="Phone" value={app.phone} />
              <Field label="CGPA" value={app.cgpa.toFixed(2)} />
              <Field label="Attendance" value={`${app.attendance}%`} />
              {app.semester != null ? <Field label="Semester" value={`Semester ${app.semester}`} /> : null}
              {app.backlogs != null ? <Field label="Live Backlogs" value={String(app.backlogs)} /> : null}
              <Field label="Student Department" value={app.department} />
              <Field label="Applied" value={fmtDate(app.appliedDate)} />
              <Field label="Applied Post" value={app.advertisementTitle} />
              {app.postDepartment ? <Field label="Post Department" value={app.postDepartment} /> : null}
            </div>
          </Card>

          {app.spiScores || app.skillsText || app.languagesKnown || app.studentSkills?.length ? (
            <Card className="p-6">
              <h2 className="mb-4 text-sm font-semibold">Academics & Skills</h2>
              {app.spiScores ? (
                <div className="mb-4">
                  <p className="mb-2 text-xs font-medium uppercase tracking-wider text-muted-foreground">SPI (per semester)</p>
                  <div className="grid grid-cols-4 gap-2 sm:grid-cols-8">
                    {Object.entries(app.spiScores)
                      .sort(([a], [b]) => a.localeCompare(b, undefined, { numeric: true }))
                      .map(([sem, spi]) => (
                        <div key={sem} className="rounded-[var(--radius)] border border-border px-2 py-1.5 text-center">
                          <p className="text-[10px] uppercase text-muted-foreground">{sem.replace("sem", "Sem ")}</p>
                          <p className="text-sm font-semibold tabular-nums">{spi}</p>
                        </div>
                      ))}
                  </div>
                </div>
              ) : null}
              {app.studentSkills?.length ? (
                <div className="mb-4">
                  <p className="mb-2 text-xs font-medium uppercase tracking-wider text-muted-foreground">Technical Skills</p>
                  <ul className="flex flex-wrap gap-1.5" role="list" aria-label="Technical skills">
                    {app.studentSkills.map((skill) => (
                      <li key={skill}>
                        <Badge variant="secondary" className="text-xs font-normal">{skill}</Badge>
                      </li>
                    ))}
                  </ul>
                </div>
              ) : null}
              {app.skillsText ? (
                <div className="mb-3">
                  <p className="mb-1 text-xs font-medium uppercase tracking-wider text-muted-foreground">Skills / Tasks the student can perform</p>
                  <p className="whitespace-pre-wrap text-sm">{app.skillsText}</p>
                </div>
              ) : null}
              {app.languagesKnown ? (
                <div>
                  <p className="mb-1 text-xs font-medium uppercase tracking-wider text-muted-foreground">Languages Known</p>
                  <p className="text-sm">{app.languagesKnown}</p>
                </div>
              ) : null}
            </Card>
          ) : null}

          <Card className="p-6">
            <h2 className="mb-4 text-sm font-semibold">Education</h2>
            <Table>
              <TableHeader>
                <TableRow>
                  <TableHead>Degree</TableHead>
                  <TableHead>Institution</TableHead>
                  <TableHead>Year</TableHead>
                  <TableHead className="text-right">CGPA</TableHead>
                </TableRow>
              </TableHeader>
              <TableBody>
                {app.education.map((e, i) => (
                  <TableRow key={i}>
                    <TableCell className="font-medium">{e.degree}</TableCell>
                    <TableCell className="text-muted-foreground">{e.institution}</TableCell>
                    <TableCell>{e.year}</TableCell>
                    <TableCell className="text-right tabular-nums">{e.cgpa}</TableCell>
                  </TableRow>
                ))}
              </TableBody>
            </Table>
          </Card>

          <Card className="p-6">
            <h2 className="mb-4 text-sm font-semibold">References</h2>
            <div className="space-y-3">
              {app.references.map((r, i) => (
                <div key={i} className="flex flex-col gap-0.5 rounded-[var(--radius)] border border-border p-3">
                  <p className="text-sm font-medium">{r.name}</p>
                  <p className="text-xs text-muted-foreground">{r.designation}</p>
                  <p className="text-xs text-muted-foreground">{r.email} · {r.phone}</p>
                </div>
              ))}
            </div>
          </Card>

          {otherApplications.length ? null : <ApplicationDetailCards app={app} />}
        </div>

        <div className="space-y-4">
          <Card className="p-6">
            <h2 className="mb-4 text-sm font-semibold">Application Timeline</h2>
            <Timeline entries={app.timeline} department={(app as { assignedDepartment?: string | null }).assignedDepartment} />
          </Card>

          <Card className="p-6">
            <h2 className="mb-4 text-sm font-semibold">Audit History</h2>
            {app.auditHistory.length === 0 ? (
              <p className="text-sm text-muted-foreground">No audit entries.</p>
            ) : (
              <ul className="space-y-3">
                {app.auditHistory.map((a) => (
                  <li key={a.id} className="border-b border-border pb-2 last:border-0">
                    <p className="text-sm font-medium uppercase">{auditLabel(a.action)}</p>
                    <p className="text-xs text-muted-foreground">
                      {a.userName} · {fmtDateTime(a.timestamp)}
                    </p>
                  </li>
                ))}
              </ul>
            )}
          </Card>
        </div>
      </div>

      <RejectDialog
        open={rejectOpen}
        onOpenChange={setRejectOpen}
        onConfirm={(input) => {
          rejectWithUndo(app.id, app.studentName, input);
          setRejectOpen(false);
        }}
      />
      <ShortlistDialog
        open={shortlistOpen}
        onOpenChange={setShortlistOpen}
        loading={shortlist.isPending}
        advertisementId={app.advertisementId}
        onConfirm={(input) =>
          shortlist.mutate(
            { id: app.id, input },
            { onSuccess: () => { toast.success("Interview Scheduled"); setShortlistOpen(false); } },
          )
        }
      />
      <InterviewDialog
        open={interviewOpen}
        onOpenChange={setInterviewOpen}
        loading={interviewComplete.isPending}
        onConfirm={(input) =>
          interviewComplete.mutate(
            { id: app.id, input },
            { onSuccess: () => { toast.success("Round 1 complete"); setInterviewOpen(false); } },
          )
        }
      />
      <JoiningDialog
        open={joiningOpen}
        onOpenChange={setJoiningOpen}
        loading={readyToJoin.isPending}
        onConfirm={(input) =>
          readyToJoin.mutate(
            { id: app.id, input },
            { onSuccess: () => { toast.success("Candidate marked Ready To Join"); setJoiningOpen(false); } },
          )
        }
      />
      {/* Terminate (after joining) — reason is mandatory; student, TEC and the
          department coordinator are all notified. */}
      <Dialog open={terminateOpen} onOpenChange={(o) => { setTerminateOpen(o); if (!o) setTerminateReason(""); }}>
        <DialogContent>
          <DialogHeader>
            <DialogTitle>Terminate Internship</DialogTitle>
            <DialogDescription>
              This closes the application permanently. The student, the Internship Cell and the department coordinator will be notified.
            </DialogDescription>
          </DialogHeader>
          <div className="space-y-1.5">
            <Label htmlFor="terminate-reason">Reason *</Label>
            <Textarea
              id="terminate-reason"
              value={terminateReason}
              onChange={(e) => setTerminateReason(e.target.value)}
              placeholder="State the reason for termination…"
              className="h-24 resize-none"
            />
          </div>
          <DialogFooter>
            <Button variant="ghost" className="cursor-pointer" onClick={() => setTerminateOpen(false)}>Cancel</Button>
            <Button
              variant="destructive"
              className="cursor-pointer"
              disabled={terminate.isPending || terminateReason.trim().length < 3}
              onClick={() =>
                terminate.mutate(
                  { id: app.id, reason: terminateReason.trim() },
                  {
                    onSuccess: () => { toast.success("Internship terminated"); setTerminateOpen(false); setTerminateReason(""); },
                    onError: (e) => toast.error(e instanceof Error ? e.message : "Failed to terminate"),
                  },
                )
              }
            >
              Terminate
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>

      {/* Complete Internship (after joining) — remarks mandatory; student, TEC
          and the department coordinator are all notified. Certificate is issued
          physically by the TEC office. */}
      <Dialog open={completeOpen} onOpenChange={(o) => { setCompleteOpen(o); if (!o) setCompleteRemarks(""); }}>
        <DialogContent>
          <DialogHeader>
            <DialogTitle>Complete Internship</DialogTitle>
            <DialogDescription>
              Marks the internship as successfully completed. The student, the Internship Cell and the department coordinator will be notified. The certificate is issued physically by the Internship Cell office.
            </DialogDescription>
          </DialogHeader>
          <div className="space-y-1.5">
            <Label htmlFor="complete-remarks">Remarks *</Label>
            <Textarea
              id="complete-remarks"
              value={completeRemarks}
              onChange={(e) => setCompleteRemarks(e.target.value)}
              placeholder="Performance summary, final feedback…"
              className="h-24 resize-none"
            />
          </div>
          <DialogFooter>
            <Button variant="ghost" className="cursor-pointer" onClick={() => setCompleteOpen(false)}>Cancel</Button>
            <Button
              className="cursor-pointer bg-emerald-600 hover:bg-emerald-700 text-white border-none"
              disabled={completeInternship.isPending || completeRemarks.trim().length < 3}
              onClick={() =>
                completeInternship.mutate(
                  { id: app.id, remarks: completeRemarks.trim() },
                  {
                    onSuccess: () => { toast.success("Internship marked completed"); setCompleteOpen(false); setCompleteRemarks(""); },
                    onError: (e) => toast.error(e instanceof Error ? e.message : "Failed to complete"),
                  },
                )
              }
            >
              Complete Internship
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>
    </>
  );
}
