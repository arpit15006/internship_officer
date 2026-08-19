import { z } from 'zod';

/**
 * Feedback-collection payloads — the officer emails a Google Form link either to
 * department coordinators (feedback about students interning in their dept) or
 * directly to the interning students (mandatory self-feedback).
 */

const formLink = z
  .string()
  .trim()
  .url('Enter a valid Google Form link (https://…)')
  .max(600);

const emailList = z
  .array(z.string().trim().email('One of the custom emails is invalid').max(160))
  .max(100)
  .optional()
  .default([]);

/** Coordinator feedback: one or more departments + optional custom recipients. */
export const coordinatorFeedbackSchema = z.object({
  departments: z.array(z.string().trim().min(1).max(120)).max(100).optional().default([]),
  customEmails: emailList,
  formLink,
});
export type CoordinatorFeedbackInput = z.infer<typeof coordinatorFeedbackSchema>;

/** Student feedback: the selected interning students (by application id). */
export const studentFeedbackSchema = z.object({
  applicationIds: z.array(z.string().trim().min(1)).min(1, 'Select at least one student').max(500),
  formLink,
});
export type StudentFeedbackInput = z.infer<typeof studentFeedbackSchema>;
