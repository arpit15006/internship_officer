import { z } from 'zod';
import { APPLICATION_STATUSES, REJECTION_REASONS } from '../constants';
import {
  idSchema,
  isoDate,
  longText,
  paginationQuery,
  requiredText,
  timeString,
} from './common';

/** Query/filter params for GET /api/applications */
export const applicationQuerySchema = paginationQuery.extend({
  status: z.enum(APPLICATION_STATUSES).optional(),
  // Free-form so it works with the real shared department names ("Internship
  // Cell", "TEC Cell") as well as any academic department. Whitelisted string.
  department: z.string().trim().max(80).optional(),
  advertisementId: idSchema.optional(),
  // Filter by gender bucket: 'male' | 'female' | 'other' (matched loosely).
  gender: z.string().trim().max(20).optional(),
  cgpaMin: z.coerce.number().min(0).max(10).optional(),
  cgpaMax: z.coerce.number().min(0).max(10).optional(),
  dateFrom: isoDate.optional(),
  dateTo: isoDate.optional(),
  search: z.string().trim().max(120).optional(),
});
export type ApplicationQuery = z.infer<typeof applicationQuerySchema>;

/** Shortlist a single application — captures interview details & notifications. */
export const shortlistSchema = z.object({
  interviewDate: isoDate,
  interviewTime: timeString,
  venue: requiredText('Venue', 1, 200),
  remarks: longText(2000).optional().default(''),
  notifyStudent: z.boolean().optional().default(true),
});
export type ShortlistInput = z.infer<typeof shortlistSchema>;

/** Reject — mandatory reason (enum + optional detail) + opt-in notify. */
export const rejectSchema = z.object({
  reason: z.enum(REJECTION_REASONS, {
    required_error: 'A rejection reason is required',
  }),
  detail: longText(1000).optional().default(''),
  notifyStudent: z.boolean().optional().default(true),
});
export type RejectInput = z.infer<typeof rejectSchema>;

/** Complete interview — result, remarks, recommendation, decision. */
export const interviewCompleteSchema = z.object({
  result: requiredText('Interview Result', 1, 100),
  remarks: longText(2000).optional().default(''),
  // No longer asked in the Round 1 dialog; kept for older records and callers.
  recommendation: longText(500).optional().default(''),
  decision: requiredText('Decision', 1, 100),
  // The ONE placement department (of the ad's placementDepartments) this
  // student is routed to for training — its coordinator takes over.
  assignedDepartment: requiredText('Training department', 1, 160),
});
export type InterviewCompleteInput = z.infer<typeof interviewCompleteSchema>;

/** Terminate a JOINED internship (TEC or the department) — reason mandatory. */
export const terminateSchema = z.object({
  reason: requiredText('Termination reason', 3, 1000),
});
export type TerminateInput = z.infer<typeof terminateSchema>;

/** Complete a JOINED internship (TEC or the department) — remarks mandatory. */
export const completeInternshipSchema = z.object({
  remarks: requiredText('Completion remarks', 3, 1000),
});
export type CompleteInternshipInput = z.infer<typeof completeInternshipSchema>;

/**
 * Ready to Join — start date, time, venue, offer notes. Reporting instructions
 * are no longer printed on the offer letter, so the form stopped asking; the
 * field stays optional so older applications that carry one still read fine.
 */
export const readyToJoinSchema = z.object({
  startDate: isoDate,
  joiningTime: timeString,
  reportingVenue: requiredText('Reporting Venue', 1, 200),
  reportingInstructions: longText(2000).optional(),
  offerLetterNotes: requiredText('Offer Letter Notes', 1, 2000),
});
export type ReadyToJoinInput = z.infer<typeof readyToJoinSchema>;

/** Round 1 completion — date/time/venue/contact person/remarks (Legacy). */
export const roundCompleteSchema = z.object({
  date: isoDate,
  time: timeString,
  venue: requiredText('Venue', 1, 200),
  contactPerson: requiredText('Contact person', 1, 200),
  remarks: requiredText('Remarks', 1, 2000),
  notifyStudent: z.boolean().optional().default(false),
});
export type RoundCompleteInput = z.infer<typeof roundCompleteSchema>;

/** Bulk action bodies. */
export const bulkShortlistSchema = z.object({
  ids: z.array(idSchema).min(1, 'Select at least one application').max(500),
  note: longText(1000).optional().default(''),
});
export type BulkShortlistInput = z.infer<typeof bulkShortlistSchema>;

/** Undo several rejections / terminations at once. */
export const bulkUndoRejectSchema = z.object({
  ids: z.array(idSchema).min(1, 'Select at least one application').max(500),
});
export type BulkUndoRejectInput = z.infer<typeof bulkUndoRejectSchema>;

export const bulkRejectSchema = z.object({
  ids: z.array(idSchema).min(1, 'Select at least one application').max(500),
  reason: z.enum(REJECTION_REASONS, {
    required_error: 'A rejection reason is required',
  }),
  detail: longText(1000).optional().default(''),
});
export type BulkRejectInput = z.infer<typeof bulkRejectSchema>;
