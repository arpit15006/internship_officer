import type {
  Advertisement,
  AdvertisementQuery,
  Application,
  ApplicationQuery,
  AuditLog,
  EmailLog,
  EmailLogQuery,
  Notification,
  NotificationQuery,
  Paginated,
  User,
} from '@icmp/shared';

/**
 * Repository interfaces — the seam between business logic and storage.
 * The JSON implementations live in ./json; Mongoose implementations can be
 * dropped in later with zero changes to services/controllers.
 */

export interface UserRepository {
  findByEmail(email: string): Promise<User | null>;
  findById(id: string): Promise<User | null>;
  updatePassword(id: string, passwordHash: string): Promise<User | null>;
  recordLogin(id: string): Promise<void>;
}

export interface AdvertisementRepository {
  list(query: AdvertisementQuery): Promise<Paginated<Advertisement>>;
  findById(id: string): Promise<Advertisement | null>;
  create(doc: Advertisement): Promise<Advertisement>;
  update(id: string, patch: Partial<Advertisement>): Promise<Advertisement | null>;
  incrementApplications(id: string, delta: number): Promise<void>;
  /** For dashboards/reports — all non-deleted ads. */
  all(): Promise<Advertisement[]>;
}

export interface ApplicationRepository {
  list(query: ApplicationQuery): Promise<Paginated<Application>>;
  findById(id: string): Promise<Application | null>;
  findManyByIds(ids: string[]): Promise<Application[]>;
  update(id: string, patch: Partial<Application>): Promise<Application | null>;
  all(): Promise<Application[]>;
}

export interface AuditLogRepository {
  append(entry: AuditLog): Promise<void>;
  listByEntity(entity: string, entityId: string): Promise<AuditLog[]>;
  all(): Promise<AuditLog[]>;
}

export interface EmailLogRepository {
  append(entry: EmailLog): Promise<void>;
  list(query: EmailLogQuery): Promise<Paginated<EmailLog>>;
  all(): Promise<EmailLog[]>;
}

export interface NotificationRepository {
  add(entry: Notification): Promise<void>;
  list(query: NotificationQuery): Promise<Paginated<Notification>>;
  unreadCount(): Promise<number>;
  markRead(id: string): Promise<Notification | null>;
  markAllRead(): Promise<number>;
}
