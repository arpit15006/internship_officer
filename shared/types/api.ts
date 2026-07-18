import type { Application, AuditLog } from './entities';

export interface ApiSuccess<T> {
  success: true;
  data: T;
  message?: string;
}

export interface ApiError {
  success: false;
  message: string;
  /** Field-level validation errors, keyed by field path. */
  errors?: Record<string, string[]>;
}

export type ApiResponse<T> = ApiSuccess<T> | ApiError;

export interface Paginated<T> {
  items: T[];
  total: number;
  page: number;
  limit: number;
  totalPages: number;
}

// Dashboard metrics
export interface DashboardMetrics {
  applications: number;
  interviewScheduled: number;
  selectedForTraining: number;
  trainingInProgress: number;
  trainingCompleted: number;
  readyToJoin: number;
  offerLettersSent: number;
}

export interface ChartDatum {
  label: string;
  value: number;
}

export interface DashboardCharts {
  applicationsPerAdvertisement: ChartDatum[];
  departmentDistribution: ChartDatum[];
  statusDistribution: ChartDatum[];
}

export interface DashboardResponse {
  metrics: DashboardMetrics;
  charts: DashboardCharts;
  recentActivity: AuditLog[];
  todaysInterviews: Application[];
  upcomingInterviews: Application[];
}
