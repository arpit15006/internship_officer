"use client";

import { useState } from "react";
import type { Application } from "@icmp/shared";
import { Card } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import { fmtDate, fmtDateTime } from "@/lib/format";

export function ExpandableText({ text }: { text: string }) {
  const [expanded, setExpanded] = useState(false);
  if (text.length <= 25) return <span>{text}</span>;

  if (expanded) {
    return (
      <span className="block">
        <span className="text-sm text-foreground break-words">{text}</span>
        <button
          type="button"
          onClick={() => setExpanded(false)}
          className="text-[11px] font-medium text-primary hover:underline ml-1.5 cursor-pointer focus:outline-none inline-block align-baseline"
        >
          Show less
        </button>
      </span>
    );
  }

  return (
    <span className="flex items-center gap-1.5 min-w-0 w-full">
      <span className="truncate text-sm text-foreground whitespace-nowrap block flex-1">
        {text}
      </span>
      <button
        type="button"
        onClick={() => setExpanded(true)}
        className="text-[11px] font-medium text-primary hover:underline shrink-0 cursor-pointer focus:outline-none"
      >
        Read full
      </button>
    </span>
  );
}

export function Field({ label, value }: { label: string; value: React.ReactNode }) {
  const displayValue = typeof value === "string" ? (
    <ExpandableText text={value} />
  ) : (
    value
  );
  return (
    <div className="space-y-0.5">
      <p className="text-xs font-medium uppercase tracking-wide text-muted-foreground">{label}</p>
      <div className="text-sm text-foreground break-words">{displayValue || "—"}</div>
    </div>
  );
}

/** True when the application has any of the stage cards below to show. */
export function hasDetailCards(app: Application): boolean {
  return !!(app.interviewDetails || app.interviewResult || app.trainingRecord || app.joiningDetails || app.rejection);
}

/**
 * The stage cards of one application: interview schedule, interview outcome
 * (Round 1), the coordinator's training record, joining / offer details and
 * the rejection. Shown on the application page, and inside each row of the
 * student's "Applications" list when they applied to more than one post.
 */
export function ApplicationDetailCards({ app }: { app: Application }) {
  return (
    <>
      {app.interviewDetails ? (
        <Card className="border-info/20 bg-info/5 p-6">
          <h2 className="mb-3 text-sm font-semibold text-info">Interview Schedule</h2>
          <div className="grid grid-cols-2 gap-4 sm:grid-cols-3">
            <Field label="Date" value={fmtDate(app.interviewDetails.date)} />
            <Field label="Time" value={app.interviewDetails.time} />
            <Field label="Venue" value={app.interviewDetails.venue} />
          </div>
          {app.interviewDetails.remarks ? (
            <p className="mt-3 text-sm text-foreground">{app.interviewDetails.remarks}</p>
          ) : null}
        </Card>
      ) : null}

      {app.interviewResult ? (
        <Card className="border-success/20 bg-success/5 p-6">
          <h2 className="mb-3 text-sm font-semibold text-success">Interview Outcome</h2>
          {/* Round 1 always stores Pass / Select For Training; those internal
              values, and the retired recommendation, are not shown. */}
          <div className="grid grid-cols-2 gap-4 sm:grid-cols-3">
            <Field
              label="Result"
              value={
                app.interviewResult.decision === "Select For Training" || app.interviewResult.result === "Pass"
                  ? "Qualified for Round 2"
                  : app.interviewResult.result
              }
            />
            {/* An element, not a string: Field would cut a long department name
                behind "Read full". */}
            <Field label="Post Dept" value={<span>{app.postDepartment || app.assignedDepartment || "—"}</span>} />
            <Field label="Completed" value={fmtDateTime(app.interviewResult.completedAt)} />
          </div>
          {app.interviewResult.remarks ? (
            <p className="mt-3 text-sm text-foreground">{app.interviewResult.remarks}</p>
          ) : null}
        </Card>
      ) : null}

      {app.trainingRecord ? (
        <Card className="border-info/20 bg-info/5 p-6">
          <h2 className="mb-3 text-sm font-semibold text-info">Coordinator Training Record</h2>
          <div className="grid grid-cols-2 gap-4 sm:grid-cols-3">
            <Field label="Mentor Name" value={app.trainingRecord.mentorName} />
            <Field label="Mentor Contact" value={app.trainingRecord.mentorContact} />
            <Field label="Duration" value={app.trainingRecord.duration ? `${app.trainingRecord.duration} day${Number(app.trainingRecord.duration) === 1 ? "" : "s"}` : "—"} />
            <Field label="Start Date" value={fmtDate(app.trainingRecord.startDate)} />
            <Field label="End Date" value={fmtDate(app.trainingRecord.endDate)} />
            <Field label="Training Status" value={<Badge variant="outline" className="border-info/20 text-info bg-info/5">{app.trainingRecord.status}</Badge>} />
            <Field label="Attendance" value={`${app.trainingRecord.attendance}%`} />
            <Field label="Performance" value={app.trainingRecord.performance || "—"} />
            <Field label="Recommendation" value={app.trainingRecord.recommendation || "—"} />
          </div>
          {app.trainingRecord.feedback ? (
            <div className="mt-3 text-sm border-t border-border pt-2 text-foreground">
              <p className="font-semibold text-xs uppercase tracking-wide text-muted-foreground mb-0.5">Coordinator Feedback</p>
              <p>{app.trainingRecord.feedback}</p>
            </div>
          ) : null}
        </Card>
      ) : null}

      {app.joiningDetails ? (
        <Card className="border-success/20 bg-success/5 p-6">
          <h2 className="mb-3 text-sm font-semibold text-success">Joining Instructions & Offer Details</h2>
          <div className="grid grid-cols-2 gap-4 sm:grid-cols-3">
            <Field label="Joining Date" value={fmtDate(app.joiningDetails.startDate)} />
            <Field label="Reporting Time" value={app.joiningDetails.joiningTime} />
            <Field label="Reporting Venue" value={app.joiningDetails.reportingVenue} />
            {app.joiningDetails.offerLetterSentAt ? (
              <Field label="Offer Letter Sent" value={fmtDateTime(app.joiningDetails.offerLetterSentAt)} />
            ) : null}
          </div>
          {app.joiningDetails.reportingInstructions ? (
            <div className="mt-3 text-sm border-t border-border pt-2 text-foreground">
              <p className="font-semibold text-xs uppercase tracking-wide text-success mb-0.5">Instructions</p>
              <p>{app.joiningDetails.reportingInstructions}</p>
            </div>
          ) : null}
          {app.joiningDetails.offerLetterNotes ? (
            <div className="mt-3 text-sm border-t border-border pt-2 text-foreground">
              <p className="font-semibold text-xs uppercase tracking-wide text-success mb-0.5">Offer Notes</p>
              <p>{app.joiningDetails.offerLetterNotes}</p>
            </div>
          ) : null}
        </Card>
      ) : null}

      {app.rejection ? (
        <Card className="border-destructive/20 bg-destructive/5 p-6">
          <h2 className="mb-2 text-sm font-semibold text-destructive">Rejection</h2>
          <p className="text-sm"><Badge variant="destructive">{app.rejection.reason}</Badge></p>
          {app.rejection.detail ? <p className="mt-2 text-sm text-foreground">{app.rejection.detail}</p> : null}
          <p className="mt-2 text-xs text-muted-foreground">{fmtDateTime(app.rejection.rejectedAt)}</p>
        </Card>
      ) : null}
    </>
  );
}
