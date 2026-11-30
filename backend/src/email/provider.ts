import mongoose from 'mongoose';
import nodemailer, { type Transporter } from 'nodemailer';
import { env } from '../config/env';
import { logger } from '../config/logger';
import { isConnectionError, smtpAddress } from './smtpAddress';

export interface EmailAttachment {
  filename: string;
  content?: Buffer | string;
  path?: string;
  contentType?: string;
}

export interface SendArgs {
  to: string;
  subject: string;
  html: string;
  text: string;
  cc?: string;
  attachments?: EmailAttachment[];
}

export interface SendResult {
  status: 'sent' | 'failed';
  previewUrl: string | null;
  error: string | null;
  messageId: string | null;
}

export interface EmailProvider {
  send(args: SendArgs): Promise<SendResult>;
  /** Verify SMTP connectivity/auth. Resolves true if the transport is usable. */
  verify(): Promise<boolean>;
}

/**
 * Nodemailer-backed provider. If SMTP_* env vars are set it uses them; otherwise
 * it auto-creates a free Ethereal test inbox and returns a preview URL per send.
 *
 * To switch to production email later, add a ResendProvider / SesProvider that
 * implements EmailProvider and select it here — nothing else changes.
 */
interface ResolvedSmtp {
  host: string; port: number; secure: boolean;
  user: string; pass: string; from: string; source: string;
}

/**
 * SMTP comes from Admin > System Settings, shared by all four portals.
 *
 * All four read the same database and the settings singleton lives in it. Admin
 * is the only writer; everyone else reads. One place to change the mailbox,
 * instead of four .env files on a server the university cannot log in to.
 *
 * The environment stays as a fallback — for an install whose settings row is
 * blank, and for the seconds before Mongo is connected. Email must never be the
 * reason a portal fails to start.
 */
const SETTINGS_TTL_MS = 60_000;
let cachedSmtp: ResolvedSmtp | null = null;
let cachedAt = 0;

function smtpFromEnv(): ResolvedSmtp {
  return {
    host: env.email.host,
    port: env.email.port || 587,
    secure: env.email.secure,
    user: env.email.user,
    pass: env.email.pass,
    from: env.email.from,
    source: 'environment',
  };
}

async function resolveSmtp(): Promise<ResolvedSmtp> {
  // Re-read periodically so a change made in Admin reaches this portal without
  // a restart. Between reads the pooled connection is reused as before.
  if (cachedSmtp && Date.now() - cachedAt < SETTINGS_TTL_MS) return cachedSmtp;

  let resolved = smtpFromEnv();
  try {
    if (mongoose.connection.readyState === 1 && mongoose.connection.db) {
      const doc = await mongoose.connection.db
        .collection('settings')
        .findOne({ _key: 'singleton' });
      const e = (doc as { email?: Record<string, unknown> } | null)?.email;
      const host = typeof e?.smtpHost === 'string' ? e.smtpHost : '';
      const user = typeof e?.smtpUsername === 'string' ? e.smtpUsername : '';
      if (host && user) {
        const port = typeof e?.smtpPort === 'number' && e.smtpPort > 0 ? e.smtpPort : 587;
        resolved = {
          host,
          port,
          // 465 is implicit TLS; anything else upgrades with STARTTLS.
          secure: port === 465,
          user,
          // Blank stored password means "keep the one in the environment", so
          // changing only the host does not require retyping it.
          pass: (typeof e?.smtpPassword === 'string' && e.smtpPassword) || env.email.pass,
          // Blank From keeps this portal's own name.
          from: (typeof e?.fromAddress === 'string' && e.fromAddress) || env.email.from,
          source: 'system settings',
        };
      }
    }
  } catch (err) {
    logger.warn('Could not read email settings — using environment', { err });
  }

  cachedSmtp = resolved;
  cachedAt = Date.now();
  return resolved;
}

/** Same credentials? Avoids tearing down a healthy pool for nothing. */
function sameSmtp(a: ResolvedSmtp | null, b: ResolvedSmtp): boolean {
  if (!a) return false;
  return (
    a.host === b.host && a.port === b.port && a.secure === b.secure &&
    a.user === b.user && a.pass === b.pass && a.from === b.from
  );
}

/**
 * Outside production no mail may reach a real person. Local copies of the
 * portals read the same SMTP settings as the server, so without this a click
 * on a laptop mails a real student. Every message goes to EMAIL_DEV_REDIRECT
 * instead, with the intended recipient kept in the subject; with no redirect
 * set, nothing is sent at all.
 */
function routeOutsideProduction(args: SendArgs): SendArgs | null {
  if (env.isProd) return args;
  const redirect = env.email.devRedirect;
  if (!redirect) {
    logger.warn('Email not sent: outside production and EMAIL_DEV_REDIRECT is unset', { to: args.to });
    return null;
  }
  const intended = [args.to, args.cc].filter(Boolean).join(', ');
  logger.info('Email redirected outside production', { intended, to: redirect });
  return { ...args, to: redirect, cc: undefined, subject: `[DEV → ${intended}] ${args.subject}` };
}

class NodemailerProvider implements EmailProvider {
  private transporter: Transporter | null = null;
  private initializing: Promise<Transporter> | null = null;
  private active: ResolvedSmtp | null = null;

  private reset(): void {
    try {
      this.transporter?.close();
    } catch {
      /* already gone */
    }
    this.transporter = null;
    this.initializing = null;
  }

  private async getTransporter(): Promise<Transporter> {
    const smtp = await resolveSmtp();

    // Rebuild only when the credentials actually changed — otherwise a healthy
    // pooled connection would be discarded every time the cache expired.
    if (this.transporter && sameSmtp(this.active, smtp)) return this.transporter;
    if (this.transporter) {
      logger.info('Email settings changed — rebuilding transport', { host: smtp.host, source: smtp.source });
      try {
        this.transporter.close();
      } catch {
        /* already gone */
      }
      this.transporter = null;
      this.initializing = null;
    }
    if (this.initializing) return this.initializing;

    this.initializing = (async () => {
      this.active = smtp;
      if (smtp.host && smtp.user) {
        // Connects by IP when the server's DNS cannot resolve the host (see smtpAddress).
        const addr = await smtpAddress(smtp.host);
        this.transporter = nodemailer.createTransport({
          host: addr.host,
          ...(addr.servername ? { servername: addr.servername, tls: { servername: addr.servername } } : {}),
          port: smtp.port,
          secure: smtp.secure,
          auth: { user: smtp.user, pass: smtp.pass },
          // Pooling reuses SMTP/TLS connections instead of a fresh handshake per
          // email — the single biggest win for multi-recipient sends. The built
          // -in rate limiter keeps us within the SMTP provider's limits.
          pool: true,
          maxConnections: env.email.poolMaxConnections,
          maxMessages: env.email.poolMaxMessages,
          rateDelta: env.email.poolRateDelta,
          rateLimit: env.email.poolRateLimit,
        });
        logger.info('Email transport: configured SMTP (pooled)', { host: smtp.host, connectTo: addr.host, via: addr.via, source: smtp.source });
      } else {
        const testAccount = await nodemailer.createTestAccount();
        this.transporter = nodemailer.createTransport({
          host: 'smtp.ethereal.email',
          port: 587,
          secure: false,
          auth: { user: testAccount.user, pass: testAccount.pass },
        });
        logger.info('Email transport: Ethereal test account created', {
          user: testAccount.user,
        });
      }
      return this.transporter;
    })();

    return this.initializing;
  }

  async send(original: SendArgs): Promise<SendResult> {
    const args = routeOutsideProduction(original);
    if (!args) {
      return { status: 'failed', previewUrl: null, error: 'Not sent: outside production and EMAIL_DEV_REDIRECT is unset', messageId: null };
    }
    try {
      const transporter = await this.getTransporter();
      const info = await transporter.sendMail({
        from: this.active?.from ?? env.email.from,
        to: args.to,
        cc: args.cc,
        subject: args.subject,
        text: args.text,
        html: args.html,
        attachments: args.attachments,
      });
      const previewUrl = nodemailer.getTestMessageUrl(info) || null;
      return {
        status: 'sent',
        previewUrl: previewUrl ? String(previewUrl) : null,
        error: null,
        messageId: info.messageId ?? null,
      };
    } catch (err) {
      logger.error('Email send failed', { err, to: args.to });
      // A network or DNS failure: rebuild the transport on the next attempt so
      // the address is looked up again (and DNS-over-HTTPS kicks in if needed).
      if (isConnectionError(err)) this.reset();
      return {
        status: 'failed',
        previewUrl: null,
        error: err instanceof Error ? err.message : 'Unknown email error',
        messageId: null,
      };
    }
  }

  /**
   * Verify SMTP connectivity + auth. Used at startup so a misconfigured mailbox
   * surfaces immediately in the logs — but never throws, so the server keeps
   * serving with email gracefully disabled.
   */
  async verify(): Promise<boolean> {
    try {
      const transporter = await this.getTransporter();
      await transporter.verify();
      return true;
    } catch (err) {
      logger.error('Email transport verify failed', { err });
      return false;
    }
  }
}

export const emailProvider: EmailProvider = new NodemailerProvider();
