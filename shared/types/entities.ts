import type {
  AdvertisementStatus,
  ApplicationStatus,
  AuditAction,
  Department,
  EmailDeliveryStatus,
  EmailTemplate,
  NotificationType,
  RejectionReason,
  Role,
} from '../constants';

/** Common audit-friendly base fields stamped on every document. */
export interface BaseEntity {
  id: string;
  createdAt: string; // ISO
  updatedAt: string; // ISO
}

// ---------------------------------------------------------------------------
// User
// ---------------------------------------------------------------------------
export interface User extends BaseEntity {
  email: string;
  name: string;
  role: Role;
  passwordHash: string;
  /**
   * Account lifecycle, owned by the Admin portal — this one only reads it.
   *
   * The users collection is shared. Admin soft-deletes and suspends accounts,
   * and login here has to honour that: an officer removed there must not still
   * be able to sign in here. Optional because rows created before these fields
   * existed do not carry them, and their absence means "active".
   */
  isDeleted?: boolean;
  status?: string;
  /**
   * Last successful sign-in, ISO-8601. Admin renders it in User Management.
   *
   * Every portal stamps it on its own login — this is the one field an officer
   * session writes into a row Admin owns, and it only ever touches the caller's
   * own document. Without it Admin showed "Never" for every officer forever.
   */
  lastLoginAt?: string | null;
}

/** User shape returned to the client (never includes the hash). */
export type SafeUser = Omit<User, 'passwordHash'>;

// ---------------------------------------------------------------------------
// Advertisement
// ---------------------------------------------------------------------------
export interface Advertisement extends BaseEntity {
  title: string;
  /** Compat display snapshot — first placement department. */
  department: Department;
  /**
   * Administrative departments (of the 78) where the internship/training will
   * actually happen. After the interview, TEC routes each selected student to
   * ONE of these.
   */
  placementDepartments?: string[];
  vacancy: number;
  /**
   * Minimum CGPA an applicant must declare. Enforced at apply time on both the
   * Student Portal form and the TEC endpoint. Absent/null = no CGPA bar.
   *
   * Note this is checked against the CGPA the student SELF-REPORTS: it stops an
   * honest applicant who does not qualify, it does not stop one who misstates
   * the number. Real enforcement needs an authoritative academic record, which
   * the system does not have.
   */
  minCGPA?: number | null;
  stipend: string;
  duration: string;
  requiredSkills: string[];
  description: string;
  responsibilities: string;
  eligibilityCriteria: string;
  interviewDate: string;
  interviewTime: string;
  venue: string;
  applicationDeadline: string;
  status: AdvertisementStatus;
  createdBy: string; // user id
  createdByName: string;
  // Soft-delete — never physically removed.
  isDeleted: boolean;
  deletedAt: string | null;
  // Denormalized counter, kept in sync by the application service.
  applicationsCount: number;
}

// ---------------------------------------------------------------------------
// Application
// ---------------------------------------------------------------------------
export interface EducationDetail {
  degree: string;
  institution: string;
  year: string;
  cgpa: number;
}

export interface Reference {
  name: string;
  designation: string;
  email: string;
  phone: string;
}

export interface ResumeRef {
  fileName: string; // stored uuid filename
  originalName: string;
  mimeType: string;
  sizeBytes: number;
  uploadedAt: string;
}

export interface TimelineMetadata {
  interview?: {
    date: string;
    time: string;
    venue: string;
    remarks?: string;
  };
  interviewResult?: {
    result: string;
    remarks?: string;
    recommendation?: string;
    decision?: string;
  };
  training?: {
    trainingId: string;
    status: string;
    feedback?: string;
    attendance?: number;
    performance?: string;
    remarks?: string;
    recommendation?: string;
  };
  joining?: {
    startDate: string;
    joiningTime: string;
    reportingVenue: string;
    reportingInstructions?: string;
    offerLetterNotes?: string;
  };
  offerLetter?: {
    sentAt: string;
    emailId: string;
  };
  rejection?: {
    reason: string;
    detail?: string;
  };
}

export interface TimelineEntry {
  id: string;
  at: string; // ISO
  type: string; // e.g. 'applied' | 'interview_scheduled' | 'selected_for_training' | 'training_in_progress' | 'training_completed' | 'ready_to_join' | 'offer_letter_sent' | 'joined' | 'rejected'
  title: string;
  description: string;
  by: string; // user id or 'system'
  role?: string;
  remarks?: string;
  previousStatus?: string;
  currentStatus?: string;
  metadata?: TimelineMetadata;
}

export interface InterviewDetails {
  date: string;
  time: string;
  venue: string;
  remarks: string;
}

export interface InterviewResultInfo {
  result: string;
  remarks: string;
  recommendation: string;
  decision: string;
  completedAt: string;
  completedBy: string;
}

export interface JoiningDetails {
  startDate: string;
  joiningTime: string;
  reportingVenue: string;
  reportingInstructions?: string;
  offerLetterNotes: string;
  offerLetterSentAt?: string;
}

export interface TrainingRecordInfo {
  trainingId: string;
  mentorName: string;
  mentorContact: string;
  startDate: string;
  endDate: string;
  duration: number;
  status: string;
  feedback: string;
  attendance: number; // percentage
  performance: string;
  remarks: string;
  recommendation: string;
}

export interface RoundOneResult {
  date: string;
  time: string;
  venue: string;
  contactPerson: string;
  remarks: string;
  completedAt: string;
  completedBy: string;
}

export interface RejectionInfo {
  reason: string;
  detail: string;
  rejectedAt: string;
  rejectedBy: string;
}

export interface Application extends BaseEntity {
  advertisementId: string;
  advertisementTitle: string;
  studentName: string;
  enrollmentNumber: string;
  email: string;
  phone: string;
  /** Gender as entered on the application form (free text: Male/Female/Other). */
  gender?: string | null;
  /** The student's OWN academic department (from their profile / form). */
  department: Department;
  /** The department the advertisement/post is published under — the
   *  "department in which the student applied". Used for the applications
   *  filter. Null for legacy records with no linked advertisement. */
  postDepartment?: string | null;
  cgpa: number;
  attendance: number; // percentage
  /** Per-semester SPI scores exactly as filled on the application form. */
  spiScores?: Record<string, number> | null;
  /** Current semester and live backlogs from the application form. */
  semester?: number | null;
  backlogs?: number | null;
  /** Free-text "tasks you can perform" (skills) from the application form. */
  skillsText?: string | null;
  /** Technical skills from the student's profile (chips), if they added any. */
  studentSkills?: string[] | null;
  /** Languages known, as typed on the application form. */
  languagesKnown?: string | null;
  education: EducationDetail[];
  references: Reference[];
  resume: ResumeRef | null;
  status: ApplicationStatus;
  appliedDate: string;
  timeline: TimelineEntry[];
  rejection: RejectionInfo | null;
  roundOne: RoundOneResult | null;
  
  // References & Workflow Fields
  trainingId: string | null;
  /** Legacy cell routing — superseded by assignedDepartment. */
  assignedCellId: string | null;
  /** Administrative department (of the 78) chosen by TEC after the interview. */
  assignedDepartment?: string | null;
  /** Set when the internship is terminated after joining (TEC or department). */
  termination?: {
    reason: string;
    terminatedAt: string;
    terminatedBy: string;
    byRole: string;
  } | null;
  /** Set when the internship is completed (TEC or department; physical cert). */
  internshipCompletion?: {
    remarks: string;
    completedAt: string;
    completedBy: string;
    byRole: string;
  } | null;
  interviewDetails: InterviewDetails | null;
  interviewResult: InterviewResultInfo | null;
  joiningDetails: JoiningDetails | null;
  trainingRecord?: TrainingRecordInfo | null; // In-memory overlay only
}

// ---------------------------------------------------------------------------
// Audit log (append-only, never deleted)
// ---------------------------------------------------------------------------
export interface AuditLog {
  id: string;
  action: AuditAction;
  userId: string;
  userName: string;
  /** Acting role. The Admin portal renders this column for the shared log. */
  role?: string;
  entity: string; // 'advertisement' | 'application' | 'email' | 'auth'
  entityId: string;
  previousValue: unknown;
  newValue: unknown;
  ip: string;
  timestamp: string;
}

// ---------------------------------------------------------------------------
// Email log (never deleted)
// ---------------------------------------------------------------------------
export interface EmailLog {
  id: string;
  recipient: string;
  recipientName: string;
  applicationId: string;
  template: EmailTemplate;
  subject: string;
  sentBy: string;
  sentByName: string;
  sentAt: string;
  deliveryStatus: EmailDeliveryStatus;
  previewUrl: string | null;
  error: string | null;
  // Shared email-service delivery metadata.
  provider?: string;
  messageId?: string | null;
  retryCount?: number;
}

// ---------------------------------------------------------------------------
// Notification
// ---------------------------------------------------------------------------
export interface Notification {
  id: string;
  title: string;
  message: string;
  type: NotificationType;
  entityId: string | null;
  link: string | null;
  read: boolean;
  createdAt: string;
}

/** One officer-editable email template, as the Emails → Templates editor shows it. */
export interface EditableEmailTemplate {
  key: string;
  label: string;
  /** Who receives it: the editor groups templates by this. */
  audience: 'student' | 'internship_cell' | 'coordinator' | 'several';
  /** When it is sent and to whom. */
  description: string;
  /** Placeholders this template can use, e.g. { key: 'name', label: "Student's name" }. */
  placeholders: { key: string; label: string }[];
  subject: string;
  body: string;
  defaultSubject: string;
  defaultBody: string;
  /** True when the officer has saved a version that differs from the default. */
  customised: boolean;
  updatedAt: string | null;
  updatedByName: string | null;
}

/** A rendered template: what the recipient would receive. */
export interface EmailTemplatePreview {
  subject: string;
  html: string;
}
