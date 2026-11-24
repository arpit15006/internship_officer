import type { EmailLogQuery } from '@icmp/shared';
import { repos } from '../repositories';

// Every mail is sent by the action that causes it (see email/mailer.ts), using
// the text set in Emails → Templates. This service only lists what was sent.
export async function listEmailLogs(query: EmailLogQuery) {
  return repos.emails.list(query);
}
