import { env } from '../config/env';
import type {
  AdvertisementRepository,
  ApplicationRepository,
  AuditLogRepository,
  EmailLogRepository,
  NotificationRepository,
  UserRepository,
} from './types';

import { jsonUserRepo } from './json/userRepo';
import { jsonAdvertisementRepo } from './json/advertisementRepo';
import { jsonApplicationRepo } from './json/applicationRepo';
import { jsonAuditRepo } from './json/auditRepo';
import { jsonEmailRepo } from './json/emailRepo';
import { jsonNotificationRepo } from './json/notificationRepo';

import {
  mongoUserRepo,
  mongoAdvertisementRepo,
  mongoApplicationRepo,
  mongoAuditRepo,
  mongoEmailRepo,
  mongoNotificationRepo,
} from './mongo';

/**
 * Single place that wires concrete repositories. Controllers/services import
 * ONLY from here — never a JSON file directly. To enable Mongo later:
 *   if (env.db === 'mongo') return mongoXRepo;
 * No other code needs to change.
 */
interface Repositories {
  users: UserRepository;
  advertisements: AdvertisementRepository;
  applications: ApplicationRepository;
  audit: AuditLogRepository;
  emails: EmailLogRepository;
  notifications: NotificationRepository;
}

function build(): Repositories {
  if (env.db === 'mongo') {
    // Mongoose-backed implementations (shared parul_internship_system DB).
    // The connection is established at server/seed bootstrap via connectMongo().
    return {
      users: mongoUserRepo,
      advertisements: mongoAdvertisementRepo,
      applications: mongoApplicationRepo,
      audit: mongoAuditRepo,
      emails: mongoEmailRepo,
      notifications: mongoNotificationRepo,
    };
  }
  return {
    users: jsonUserRepo,
    advertisements: jsonAdvertisementRepo,
    applications: jsonApplicationRepo,
    audit: jsonAuditRepo,
    emails: jsonEmailRepo,
    notifications: jsonNotificationRepo,
  };
}

export const repos = build();
export type { Repositories };
