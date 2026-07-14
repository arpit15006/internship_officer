import { z } from 'zod';
import { paginationQuery } from './common';

export const notificationQuerySchema = paginationQuery.extend({
  unreadOnly: z.coerce.boolean().optional().default(false),
});
export type NotificationQuery = z.infer<typeof notificationQuerySchema>;
