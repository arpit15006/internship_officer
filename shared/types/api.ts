/** Standard API envelope shared by backend responses and the frontend client. */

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
  totalAdvertisements: number;
  activeAdvertisements: number;
  applicationsReceived: number;
  shortlistedStudents: number;
  rejectedStudents: number;
  round1Completed: number;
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
}
