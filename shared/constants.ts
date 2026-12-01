/**
 * Central enums & constants — the single source of truth shared by backend and frontend.
 * Keep this file free of runtime dependencies so it can be imported anywhere.
 */

// ---------------------------------------------------------------------------
// Roles
// ---------------------------------------------------------------------------
export const ROLES = ['internship_cell'] as const;
export type Role = (typeof ROLES)[number];

// ---------------------------------------------------------------------------
// Advertisement status
// ---------------------------------------------------------------------------
/**
 * Longest free text a student may type on the application form. Sized so the
 * printed application form stays one A4 page (the renderer also shrinks the
 * font to fit). The Student portal form uses the same numbers.
 */
export const APPLICATION_TEXT_LIMITS = {
  tasksCanPerform: 500,
  supportInformation: 250,
} as const;

export const ADVERTISEMENT_STATUSES = [
  'Draft',
  'Published',
  'Closed',
  'Archived',
] as const;
export type AdvertisementStatus = (typeof ADVERTISEMENT_STATUSES)[number];

// ---------------------------------------------------------------------------
// Application status
// ---------------------------------------------------------------------------
export const APPLICATION_STATUS = {
  APPLIED: 'Applied',
  INTERVIEW_SCHEDULED: 'Interview Scheduled',
  SELECTED_FOR_TRAINING: 'Selected For Training',
  TRAINING_IN_PROGRESS: 'Training In Progress',
  TRAINING_COMPLETED: 'Training Completed',
  REJECTED: 'Rejected',
  READY_TO_JOIN: 'Ready To Join',
  JOINED: 'Joined',
  // Department coordinator rejected the student before joining (app closed).
  REJECTED_BY_DEPARTMENT: 'Rejected by Department',
  // Terminated after joining (by TEC or the department; app closed).
  TERMINATED: 'Terminated',
  // Internship finished successfully (marked by TEC or the department).
  INTERNSHIP_COMPLETED: 'Internship Completed',
} as const;

export const APPLICATION_STATUSES = [
  APPLICATION_STATUS.APPLIED,
  APPLICATION_STATUS.INTERVIEW_SCHEDULED,
  APPLICATION_STATUS.SELECTED_FOR_TRAINING,
  APPLICATION_STATUS.TRAINING_IN_PROGRESS,
  APPLICATION_STATUS.TRAINING_COMPLETED,
  APPLICATION_STATUS.REJECTED,
  APPLICATION_STATUS.READY_TO_JOIN,
  APPLICATION_STATUS.JOINED,
  APPLICATION_STATUS.REJECTED_BY_DEPARTMENT,
  APPLICATION_STATUS.TERMINATED,
  APPLICATION_STATUS.INTERNSHIP_COMPLETED,
] as const;
export type ApplicationStatus = (typeof APPLICATION_STATUSES)[number];

/**
 * What users see for a status, where it differs from the stored value. The
 * stored value never changes — the other portals match on it — only the label.
 * "Selected For Training" reads "Selected for Round 2": the interview is
 * Round 1, department training is Round 2.
 */
export const APPLICATION_STATUS_LABELS: Partial<Record<string, string>> = {
  [APPLICATION_STATUS.SELECTED_FOR_TRAINING]: 'Selected for Round 2',
};
export function applicationStatusLabel(status: string): string {
  return APPLICATION_STATUS_LABELS[status] ?? status;
}

// ---------------------------------------------------------------------------
// Rejection reasons (mandatory, stored permanently)
// ---------------------------------------------------------------------------
export const REJECTION_REASONS = [
  'Low CGPA',
  'Attendance Criteria Not Met',
  'Position Filled',
  'Incomplete Application',
  'Other',
] as const;
export type RejectionReason = (typeof REJECTION_REASONS)[number];

// ---------------------------------------------------------------------------
// Email templates
// ---------------------------------------------------------------------------
export const EMAIL_TEMPLATES = [
  // Legacy officer-driven templates (kept for backward compatibility).
  'shortlist',
  'interview_call',
  'rejection',
  'round_completion',
  'offer_letter',
  // Lifecycle templates served by the shared Nodemailer email service.
  'welcome',
  'account_created',
  'password_reset',
  'application_submitted',
  'new_application',
  'interview_scheduled',
  'interview_reminder',
  'selected_for_training',
  'training_started',
  'training_updated',
  'training_completed',
  'ready_to_join',
  'department_rejected',
  'terminated',
  'student_joined',
  'completion_certificate',
  'internship_completed',
  // Feedback collection (officer-driven Google Form links).
  'coordinator_feedback_request',
  'student_feedback_request',
] as const;
export type EmailTemplate = (typeof EMAIL_TEMPLATES)[number];

export const EMAIL_TEMPLATE_LABELS: Record<EmailTemplate, string> = {
  shortlist: 'Shortlist Email',
  interview_call: 'Interview Call Email',
  rejection: 'Rejection Email',
  round_completion: 'Round Completion Email',
  offer_letter: 'Offer Letter Email',
  welcome: 'Welcome Email',
  account_created: 'Account Created Email',
  password_reset: 'Password Reset Email',
  application_submitted: 'Application Submitted Email',
  new_application: 'New Application Alert',
  interview_scheduled: 'Interview Scheduled Email',
  interview_reminder: 'Interview Reminder Email',
  selected_for_training: 'Selected for Round 2 Email',
  training_started: 'Training Started Email',
  training_updated: 'Training Updated Email',
  training_completed: 'Training Completed Email',
  ready_to_join: 'Ready To Join Email',
  department_rejected: 'Rejected by Department Email',
  terminated: 'Termination Email',
  student_joined: 'Student Joined Email',
  completion_certificate: 'Completion Certificate Email',
  internship_completed: 'Internship Completed Email',
  coordinator_feedback_request: 'Coordinator Feedback Request',
  student_feedback_request: 'Student Feedback Request',
};

// ---------------------------------------------------------------------------
// Email delivery status
// ---------------------------------------------------------------------------
export const EMAIL_DELIVERY_STATUSES = ['sent', 'failed', 'preview'] as const;
export type EmailDeliveryStatus = (typeof EMAIL_DELIVERY_STATUSES)[number];

// ---------------------------------------------------------------------------
// Audit actions
// ---------------------------------------------------------------------------
export const AUDIT_ACTIONS = [
  'ADVERTISEMENT_CREATED',
  'ADVERTISEMENT_EDITED',
  'ADVERTISEMENT_CLOSED',
  'ADVERTISEMENT_ARCHIVED',
  'ADVERTISEMENT_DELETED',
  'APPLICATION_SUBMITTED',
  'APPLICATION_WITHDRAWN',
  'APPLICATION_SHORTLISTED',
  'APPLICATION_REJECTED',
  'APPLICATION_REJECTION_UNDONE',
  'APPLICATION_UNDER_REVIEW',
  'ROUND_COMPLETED',
  'EMAIL_SENT',
  'REPORT_EXPORTED',
  'AUTH_LOGIN',
  'AUTH_LOGOUT',
  'INTERVIEW_SCHEDULED',
  'INTERVIEW_COMPLETED',
  'READY_TO_JOIN',
  'OFFER_LETTER_SENT',
  'APPLICATION_JOINED',
  'APPLICATION_TERMINATED',
  'APPLICATION_REJECTED_BY_DEPARTMENT',
  'APPLICATION_INTERNSHIP_COMPLETED',
  'EMAIL_TEMPLATE_UPDATED',
  'EMAIL_TEMPLATE_RESET',
] as const;
export type AuditAction = (typeof AUDIT_ACTIONS)[number];

// ---------------------------------------------------------------------------
// Notification types
// ---------------------------------------------------------------------------
export const NOTIFICATION_TYPES = [
  'advertisement',
  'shortlist',
  'rejection',
  'round',
  'email',
  'system',
  'interview_scheduled',
  'interview_completed',
  'ready_to_join',
  'department_rejected',
  'terminated',
  'offer_letter_sent',
  'internship_completed',
] as const;
export type NotificationType = (typeof NOTIFICATION_TYPES)[number];

// ---------------------------------------------------------------------------
// Departments (10) — used by seed + filters
// ---------------------------------------------------------------------------
export const DEPARTMENTS = [
  'Computer Science',
  'Information Technology',
  'Electronics & Communication',
  'Electrical Engineering',
  'Mechanical Engineering',
  'Civil Engineering',
  'Chemical Engineering',
  'Biotechnology',
  'Mathematics & Computing',
  'Data Science',
] as const;
// Post cell→department restructure the system runs on the 78 administrative
// departments (DB-driven), so Department is an open string. The legacy
// 10-entry DEPARTMENTS list above remains only for old seed/filters.
export type Department = string;

// ---------------------------------------------------------------------------
// Report types & export formats
// ---------------------------------------------------------------------------
export const REPORT_TYPES = [
  'applications',
  'department',
  'selections',
  'final',
] as const;
export type ReportType = (typeof REPORT_TYPES)[number];

export const EXPORT_FORMATS = ['excel', 'csv', 'pdf'] as const;
export type ExportFormat = (typeof EXPORT_FORMATS)[number];

// ---------------------------------------------------------------------------
// Misc limits
// ---------------------------------------------------------------------------
export const FILE_UPLOAD = {
  MAX_BYTES: 5 * 1024 * 1024, // 5MB
  ALLOWED_EXTENSIONS: ['.pdf', '.docx'] as const,
  ALLOWED_MIME: [
    'application/pdf',
    'application/vnd.openxmlformats-officedocument.wordprocessingml.document',
  ] as const,
};

export const PAGINATION = {
  DEFAULT_PAGE: 1,
  DEFAULT_LIMIT: 20,
  MAX_LIMIT: 100,
};

export const GENERIC_ERROR_MESSAGE = 'Something went wrong';
