import mongoose, { type Model } from 'mongoose';

// Type-level escape hatch: mongoose 8.x Schema/model generic inference explodes
// TypeScript's memory (>8 GB heap) on a many-schema file, OOM-killing `tsc`.
// Runtime behaviour is IDENTICAL — typing is applied once at the makeModel<T>
// boundary below instead of per-schema.
type LooseSchema = {
  new (def: Record<string, unknown>, opts?: unknown): LooseSchemaInstance;
  Types: typeof mongoose.Schema.Types;
};
type LooseSchemaInstance = { index: (spec: Record<string, 1 | -1>, opts?: Record<string, unknown>) => void };
const Schema = mongoose.Schema as unknown as LooseSchema;
const looseModel = mongoose.model as unknown as (
  name: string,
  schema: LooseSchemaInstance,
  collection: string,
) => unknown;
const models = mongoose.models as Record<string, unknown>;
import {
  ADVERTISEMENT_STATUSES,
  APPLICATION_STATUSES,
  AUDIT_ACTIONS,
  DEPARTMENTS,
  EMAIL_DELIVERY_STATUSES,
  EMAIL_TEMPLATES,
  NOTIFICATION_TYPES,
  REJECTION_REASONS,
  type Advertisement,
  type Application,
  type AuditLog,
  type EmailLog,
  type Notification,
  type User,
} from '@icmp/shared';

/**
 * Mongoose models for the shared `parul_internship_system` database.
 *
 * Every document keeps its own string `id` (e.g. `adv_001`) — Mongo's ObjectId
 * `_id` is auto-created but hidden. A toJSON/toObject transform strips `_id`
 * and `__v` so plain objects returned to the repositories/services match the
 * shared entity types exactly (no Mongoose internals leak out).
 */

const baseOptions = {
  // We use our own string `id`; keep _id but never expose it.
  toJSON: {
    virtuals: false,
    versionKey: false,
    transform(_doc: unknown, ret: Record<string, unknown>) {
      delete ret._id;
      return ret;
    },
  },
  toObject: {
    virtuals: false,
    versionKey: false,
    transform(_doc: unknown, ret: Record<string, unknown>) {
      delete ret._id;
      return ret;
    },
  },
} as const;

// Reuse an existing compiled model if present (tsx watch re-imports).
function makeModel<T>(name: string, schema: LooseSchemaInstance, collection: string): Model<T> {
  return (models[name] ?? looseModel(name, schema, collection)) as Model<T>;
}

// ---------------------------------------------------------------------------
// User
// ---------------------------------------------------------------------------
const userSchema = new Schema(
  {
    id: { type: String, required: true, unique: true, index: true },
    email: { type: String, required: true, index: true },
    name: { type: String, required: true },
    role: { type: String, required: true },
    passwordHash: { type: String, required: true },
    // Declared only so the login stamp survives: this schema is strict, and a
    // strict schema drops undeclared paths from an update without erroring.
    // No default — Admin owns the row and writes the initial null itself.
    lastLoginAt: { type: String },
    createdAt: { type: String, required: true },
    updatedAt: { type: String, required: true },
  },
  baseOptions,
);
export const UserModel = makeModel<User>('User', userSchema, 'users');

// ---------------------------------------------------------------------------
// Advertisement
// ---------------------------------------------------------------------------
const advertisementSchema = new Schema(
  {
    id: { type: String, required: true, unique: true, index: true },
    title: { type: String, required: true },
    // Ads no longer carry a placement department (Nov 2026): the department is
    // chosen per student at Round 1. Older ads keep theirs for reference.
    department: { type: String, default: '' },
    placementDepartments: { type: [String], default: [] },
    vacancy: { type: Number, required: true },
    // Minimum CGPA an applicant must declare; null = no bar.
    minCGPA: { type: Number, default: null },
    stipend: { type: String, default: '' },
    duration: { type: String, default: '' },
    requiredSkills: { type: [String], default: [] },
    description: { type: String, default: '' },
    responsibilities: { type: String, default: '' },
    eligibilityCriteria: { type: String, default: '' },
    interviewDate: { type: String, default: '' },
    interviewTime: { type: String, default: '' },
    venue: { type: String, default: '' },
    applicationDeadline: { type: String, default: '' },
    status: { type: String, enum: ADVERTISEMENT_STATUSES, required: true },
    createdBy: { type: String, required: true },
    createdByName: { type: String, required: true },
    isDeleted: { type: Boolean, default: false, index: true },
    deletedAt: { type: String, default: null },
    applicationsCount: { type: Number, default: 0 },
    createdAt: { type: String, required: true },
    updatedAt: { type: String, required: true },
  },
  baseOptions,
);
export const AdvertisementModel = makeModel<Advertisement>(
  'Advertisement',
  advertisementSchema,
  'advertisements',
);

// ---------------------------------------------------------------------------
// Application (with embedded subdocs)
// ---------------------------------------------------------------------------
const educationSchema = new Schema(
  { degree: String, institution: String, year: String, cgpa: Number },
  { _id: false },
);
const referenceSchema = new Schema(
  { name: String, designation: String, email: String, phone: String },
  { _id: false },
);
const resumeSchema = new Schema(
  { fileName: String, originalName: String, mimeType: String, sizeBytes: Number, uploadedAt: String },
  { _id: false },
);
const timelineSchema = new Schema(
  {
    id: String,
    at: String,
    type: String,
    title: String,
    description: String,
    by: String,
    role: String,
    remarks: String,
    previousStatus: String,
    currentStatus: String,
    metadata: Schema.Types.Mixed,
  },
  { _id: false },
);
const roundOneSchema = new Schema(
  {
    date: String,
    time: String,
    venue: String,
    contactPerson: String,
    remarks: String,
    completedAt: String,
    completedBy: String,
  },
  { _id: false },
);
const rejectionSchema = new Schema(
  { reason: { type: String, enum: REJECTION_REASONS }, detail: String, rejectedAt: String, rejectedBy: String },
  { _id: false },
);
const interviewDetailsSchema = new Schema(
  { date: String, time: String, venue: String, remarks: String },
  { _id: false },
);
const interviewResultSchema = new Schema(
  { result: String, remarks: String, recommendation: String, decision: String, completedAt: String, completedBy: String },
  { _id: false },
);
const joiningDetailsSchema = new Schema(
  { startDate: String, joiningTime: String, reportingVenue: String, reportingInstructions: String, offerLetterNotes: String, offerLetterSentAt: String },
  { _id: false },
);

// SHARED collection: sibling apps write applications with fields like
// applicationId, studentId, internshipId, internshipSnapshot, applicationStatus.
// strict:false preserves those; the repo maps them to our Application entity and
// stores our extension fields (timeline/rejection/roundOne) alongside.
const applicationSchema = new Schema(
  {
    id: { type: String, index: true },
    applicationId: { type: String, index: true },
    advertisementId: { type: String, index: true },
    advertisementTitle: { type: String },
    studentName: { type: String },
    enrollmentNumber: { type: String },
    email: { type: String },
    phone: { type: String, default: '' },
    department: { type: String },
    cgpa: { type: Number },
    attendance: { type: Number, default: 0 },
    education: { type: [educationSchema], default: [] },
    references: { type: [referenceSchema], default: [] },
    resume: { type: resumeSchema, default: null },
    status: { type: String },
    applicationStatus: { type: String },
    appliedDate: { type: String },
    timeline: { type: [timelineSchema], default: [] },
    rejection: { type: rejectionSchema, default: null },
    roundOne: { type: roundOneSchema, default: null },
    trainingId: { type: String, default: null },
    assignedCellId: { type: String, default: null },
    assignedDepartment: { type: String, default: null, index: true },
    interviewDetails: { type: interviewDetailsSchema, default: null },
    interviewResult: { type: interviewResultSchema, default: null },
    joiningDetails: { type: joiningDetailsSchema, default: null },
    createdAt: { type: String },
    updatedAt: { type: String },
  },
  { ...baseOptions, strict: false },
);
// Race-safe guard against duplicate applications for the same student+advert.
// Partial so it only applies to docs that have both keys (never clobbers
// sibling shapes / nulls). Backs the app-level dup-check with a DB constraint.
applicationSchema.index(
  { advertisementId: 1, studentId: 1 },
  {
    unique: true,
    partialFilterExpression: {
      advertisementId: { $exists: true },
      studentId: { $exists: true },
    },
  },
);
export const ApplicationModel = makeModel<Application>('Application', applicationSchema, 'applications');

// SHARED students collection (friend's schema). Read-only join source for
// enriching application records with student profile data.
export interface CellStudentDoc {
  id: string;
  studentId: string;
  studentName: string;
  enrollmentNumber: string;
  department: string;
  email: string;
  contactNumber: string;
  cgpa: number;
  skills: string[];
  address: string;
  semester: number;
}
const cellStudentSchema = new Schema(
  {
    id: { type: String, index: true },
    studentId: { type: String, index: true },
    studentName: String,
    enrollmentNumber: { type: String, index: true },
    department: String,
    email: String,
    contactNumber: String,
    cgpa: Number,
    skills: [String],
    address: String,
    semester: Number,
  },
  { ...baseOptions, strict: false },
);
export const StudentModel = makeModel<CellStudentDoc>('Student', cellStudentSchema, 'students');

// ---------------------------------------------------------------------------
// Audit log (append-only)
// ---------------------------------------------------------------------------
const auditSchema = new Schema(
  {
    id: { type: String, required: true, unique: true, index: true },
    action: { type: String, enum: AUDIT_ACTIONS, required: true },
    userId: { type: String, required: true },
    userName: { type: String, required: true },
    // Acting role. The Admin portal shows this column for every audit row in
    // the shared collection, and a row without it renders as a blank. The
    // schema is strict, so it must be declared or the write is dropped.
    role: { type: String, default: '' },
    entity: { type: String, required: true, index: true },
    entityId: { type: String, required: true, index: true },
    previousValue: { type: Schema.Types.Mixed, default: null },
    newValue: { type: Schema.Types.Mixed, default: null },
    ip: { type: String, default: '' },
    timestamp: { type: String, required: true },
    /**
     * TTL anchor. `timestamp` is an ISO string, which a MongoDB TTL index
     * cannot act on, so retention is carried by this Date instead. It MUST be
     * declared: the schema is strict, and an undeclared field is silently
     * dropped on write.
     */
    expireAt: { type: Date, default: null },
  },
  baseOptions,
);
// Server-side expiry. Rows written before this field existed have null and are
// kept indefinitely, which is the safe direction.
auditSchema.index({ expireAt: 1 }, { expireAfterSeconds: 0 });
export const AuditLogModel = makeModel<AuditLog>('AuditLog', auditSchema, 'auditLogs');

// ---------------------------------------------------------------------------
// Email log (append-only)
// ---------------------------------------------------------------------------
const emailSchema = new Schema(
  {
    id: { type: String, required: true, unique: true, index: true },
    recipient: { type: String, required: true },
    recipientName: { type: String, default: '' },
    applicationId: { type: String, default: '' },
    template: { type: String, enum: EMAIL_TEMPLATES, required: true },
    subject: { type: String, required: true },
    sentBy: { type: String, required: true },
    sentByName: { type: String, default: '' },
    sentAt: { type: String, required: true },
    deliveryStatus: { type: String, enum: EMAIL_DELIVERY_STATUSES, required: true },
    previewUrl: { type: String, default: null },
    error: { type: String, default: null },
    // Shared email-service delivery metadata.
    provider: { type: String, default: 'smtp' },
    messageId: { type: String, default: null },
    retryCount: { type: Number, default: 0 },
    expireAt: { type: Date, default: null },
  },
  baseOptions,
);
// Server-side expiry, like auditLogs: every portal stamps new rows with
// expireAt = sent + EMAIL_LOG_RETENTION_DAYS (default 730). Email logs were
// never deleted and only grow. Rows written before this have no expireAt and
// are kept (see SYSTEM.md for the one-off backfill).
emailSchema.index({ expireAt: 1 }, { expireAfterSeconds: 0 });
export const EmailLogModel = makeModel<EmailLog>('EmailLog', emailSchema, 'emailLogs');

// Officer-edited email templates (Emails → Templates), owned by this portal.
// Only edits are stored: a template with no row here uses its built-in default
// (email/templates/editable.ts), so "reset to default" deletes the row.
export interface EmailTemplateOverride {
  key: string;
  subject: string;
  body: string;
  updatedAt: string;
  updatedBy: string;
  updatedByName: string;
}
const emailTemplateSchema = new Schema(
  {
    key: { type: String, required: true, unique: true },
    subject: { type: String, required: true },
    body: { type: String, required: true },
    updatedAt: { type: String, required: true },
    updatedBy: { type: String, default: '' },
    updatedByName: { type: String, default: '' },
  },
  baseOptions,
);
export const EmailTemplateModel = makeModel<EmailTemplateOverride>(
  'EmailTemplate',
  emailTemplateSchema,
  'emailTemplates',
);

// ---------------------------------------------------------------------------
// Notification
// ---------------------------------------------------------------------------
const notificationSchema = new Schema(
  {
    id: { type: String, required: true, unique: true, index: true },
    title: { type: String, required: true },
    message: { type: String, default: '' },
    type: { type: String, enum: NOTIFICATION_TYPES, required: true },
    entityId: { type: String, default: null },
    link: { type: String, default: null },
    read: { type: Boolean, default: false, index: true },
    // Optional recipient targeting so student-facing notifications reach the
    // right student's feed in the shared notifications collection.
    recipientId: { type: String, default: null, index: true },
    studentId: { type: String, default: null },
    createdAt: { type: String, required: true },
  },
  baseOptions,
);
export const NotificationModel = makeModel<Notification>('Notification', notificationSchema, 'notifications');
