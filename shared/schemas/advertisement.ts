import { z } from 'zod';
import { ADVERTISEMENT_STATUSES } from '../constants';
import {
  futureDate,
  isoDate,
  longText,
  noHtmlString,
  paginationQuery,
  requiredText,
  timeString,
} from './common';

/**
 * Advertisement create payload — validated on POST /api/advertisements.
 * Mirrors the PRD "Create Advertisement" fields and validation rules.
 */
/** Email-audience targeting (institutes / academic departments). */
export const adTargetingSchema = z.object({
  allInstitutes: z.boolean().default(false),
  institutes: z
    .array(
      z.object({
        code: noHtmlString(40),
        allDepartments: z.boolean().default(false),
        departments: z.array(noHtmlString(160)).max(300).default([]),
      }),
    )
    .max(100)
    .default([]),
});
export type AdTargetingInput = z.infer<typeof adTargetingSchema>;

export const createAdvertisementSchema = z.object({
  // Compat single department — optional now; derived from placementDepartments
  // when omitted. At least one of the two must yield a department (service).
  department: noHtmlString(160).optional(),
  // Administrative departments (of the 78) where the internship happens.
  placementDepartments: z.array(noHtmlString(160)).max(78).optional(),
  // Email audience + the "send email" toggle chosen at posting time.
  targeting: adTargetingSchema.optional(),
  sendEmail: z.boolean().optional().default(true),
  title: requiredText('Internship Title', 3, 150),
  vacancy: z.coerce
    .number({ invalid_type_error: 'Vacancy must be a number' })
    .int('Vacancy must be a whole number')
    .min(1, 'Vacancy must be greater than 0')
    .max(10000),
  // Minimum CGPA an applicant must declare. Optional — omitted means no bar.
  minCGPA: z.coerce
    .number({ invalid_type_error: 'Minimum CGPA must be a number' })
    .min(0, 'Minimum CGPA cannot be negative')
    .max(10, 'Minimum CGPA cannot exceed 10')
    .nullable()
    .optional(),
  stipend: noHtmlString(60).optional().default(''),
  duration: noHtmlString(60).optional().default(''),
  requiredSkills: z
    .array(noHtmlString(60))
    .max(40)
    .optional()
    .default([]),
  description: longText(10000).optional().default(''),
  responsibilities: longText(10000).optional().default(''),
  eligibilityCriteria: longText(5000).optional().default(''),
  interviewDate: futureDate('Interview date'),
  interviewTime: timeString,
  venue: noHtmlString(200).optional().default(''),
  applicationDeadline: futureDate('Application deadline'),
  status: z.enum(ADVERTISEMENT_STATUSES).default('Draft'),
});
export type CreateAdvertisementInput = z.infer<typeof createAdvertisementSchema>;

/**
 * Edit payload — all fields optional (PATCH semantics). Future-date checks only
 * apply if the field is present. We relax the future-date rule on edit since an
 * already-published ad may legitimately keep a past date; the service layer
 * enforces transition rules.
 */
export const updateAdvertisementSchema = z
  .object({
    department: noHtmlString(160).optional(),
    placementDepartments: z.array(noHtmlString(160)).max(78).optional(),
    targeting: adTargetingSchema.optional(),
    sendEmail: z.boolean().optional(),
    title: requiredText('Internship Title', 3, 150).optional(),
    vacancy: z.coerce.number().int().min(1).max(10000).optional(),
    // Minimum CGPA an applicant must declare. Optional — omitted means no bar.
  minCGPA: z.coerce
    .number({ invalid_type_error: 'Minimum CGPA must be a number' })
    .min(0, 'Minimum CGPA cannot be negative')
    .max(10, 'Minimum CGPA cannot exceed 10')
    .nullable()
    .optional(),
  stipend: noHtmlString(60).optional(),
    duration: noHtmlString(60).optional(),
    requiredSkills: z.array(noHtmlString(60)).max(40).optional(),
    description: longText(10000).optional(),
    responsibilities: longText(10000).optional(),
    eligibilityCriteria: longText(5000).optional(),
    interviewDate: isoDate.optional(),
    interviewTime: timeString.optional(),
    venue: noHtmlString(200).optional(),
    applicationDeadline: isoDate.optional(),
    status: z.enum(ADVERTISEMENT_STATUSES).optional(),
  })
  .refine((d: Record<string, unknown>) => Object.keys(d).length > 0, {
    message: 'No fields to update',
  });
export type UpdateAdvertisementInput = z.infer<typeof updateAdvertisementSchema>;

/** Status-change action body (close / archive). */
export const advertisementStatusActionSchema = z.object({
  status: z.enum(ADVERTISEMENT_STATUSES),
});

/** Query/filter params for GET /api/advertisements */
export const advertisementQuerySchema = paginationQuery.extend({
  status: z.enum(ADVERTISEMENT_STATUSES).optional(),
  department: noHtmlString(120).optional(),
  search: z.string().trim().max(120).optional(),
  includeDeleted: z.coerce.boolean().optional().default(false),
});
export type AdvertisementQuery = z.infer<typeof advertisementQuerySchema>;
