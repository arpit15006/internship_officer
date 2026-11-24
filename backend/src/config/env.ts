import dotenv from 'dotenv';
import path from 'path';

dotenv.config({ path: path.resolve(process.cwd(), '.env') });

function required(key: string, fallback?: string): string {
  const v = process.env[key] ?? fallback;
  if (v === undefined) {
    throw new Error(`Missing required environment variable: ${key}`);
  }
  return v;
}

export const env = {
  port: parseInt(process.env.PORT ?? '4000', 10),
  nodeEnv: process.env.NODE_ENV ?? 'development',
  isProd: process.env.NODE_ENV === 'production',
  frontendOrigin: process.env.FRONTEND_ORIGIN ?? 'http://localhost:3000',
  // Student Portal frontends (Vite) allowed to call the student-facing routes.
  studentOrigins: (process.env.STUDENT_ORIGIN ??
    'http://localhost:5173,http://localhost:5174,http://localhost:5175')
    .split(',')
    .map((s) => s.trim())
    .filter(Boolean),
  /**
   * Canonical Student Portal URL used as the CTA link in STUDENT-facing emails
   * (e.g. the "new opportunity" broadcast). This is NOT frontendOrigin — that
   * is the officer portal, which rejects student credentials.
   */
  studentPortalUrl: (process.env.STUDENT_PORTAL_URL ??
    (process.env.STUDENT_ORIGIN ?? 'http://localhost:5173').split(',')[0]).trim(),

  jwt: {
    // REQUIRED — the server must never run with default authentication secrets
    // (parity with the Student & Coordinator portals). Fails fast if missing.
    accessSecret: required('JWT_ACCESS_SECRET'),
    refreshSecret: required('JWT_REFRESH_SECRET'),
    accessTtl: process.env.ACCESS_TOKEN_TTL ?? '15m',
    refreshTtl: process.env.REFRESH_TOKEN_TTL ?? '7d',
  },
  // Shared secret used to VERIFY student access tokens minted by the Student
  // Portal backend. REQUIRED — must EXACTLY match the Student backend's
  // JWT_ACCESS_SECRET. Fails fast (no default) so a misconfigured cross-portal
  // auth contract is caught at startup instead of silently 401-ing every
  // student apply/withdraw/document request.
  studentJwtAccessSecret: required('STUDENT_JWT_ACCESS_SECRET'),
  bcryptRounds: parseInt(process.env.BCRYPT_ROUNDS ?? '12', 10),

  seed: {
    email: process.env.SEED_OFFICER_EMAIL ?? 'officer@icmp.local',
    password: process.env.SEED_OFFICER_PASSWORD ?? 'ChangeMe@123',
    name: process.env.SEED_OFFICER_NAME ?? 'Internship Cell Officer',
  },

  db: 'mongo' as const,
  mongoUri: process.env.MONGODB_URI ?? '',
  mongoDbName: process.env.MONGODB_DB_NAME ?? 'parul_internship_system',

  email: {
    // Outside production every mail goes here instead (see email/provider.ts).
    devRedirect: (process.env.EMAIL_DEV_REDIRECT ?? '').trim(),
    host: process.env.SMTP_HOST ?? '',
    port: process.env.SMTP_PORT ? parseInt(process.env.SMTP_PORT, 10) : 0,
    // SMTP_SECURE overrides the port-based heuristic (true => 465/implicit TLS).
    secure: process.env.SMTP_SECURE
      ? process.env.SMTP_SECURE === 'true'
      : parseInt(process.env.SMTP_PORT ?? '0', 10) === 465,
    user: process.env.SMTP_USER ?? '',
    pass: process.env.SMTP_PASS ?? '',
    from:
      process.env.MAIL_FROM ??
      process.env.EMAIL_FROM ??
      'Internship Management System <no-reply@icmp.local>',
    // Authority/coordinator address that shortlisted applications are forwarded to.
    coordinator: process.env.COORDINATOR_EMAIL ?? 'coordinator@icmp.local',
    // SMTP connection-pool throughput. Defaults suit a real SMTP relay; raise
    // via .env for the university SMTP (e.g. EMAIL_RATE_LIMIT=60), or lower for
    // Gmail if it throttles. No code change needed to retune.
    poolMaxConnections: parseInt(process.env.EMAIL_MAX_CONNECTIONS ?? '15', 10),
    poolMaxMessages: parseInt(process.env.EMAIL_MAX_MESSAGES ?? '300', 10),
    poolRateDelta: parseInt(process.env.EMAIL_RATE_DELTA ?? '1000', 10),
    poolRateLimit: parseInt(process.env.EMAIL_RATE_LIMIT ?? '25', 10),
    // Human-readable provider label recorded on every email log entry.
    provider: process.env.SMTP_HOST ? 'gmail-smtp' : 'ethereal',
  },
};

// Cookie config derived from env — Secure only in prod (localhost is http).
// COOKIE_SAMESITE=none is required when the frontend and backend live on
// different sites (e.g. Vercel frontend → Render backend); 'none' forces
// Secure per the spec. Defaults to 'strict' for same-origin deployments.
const rawSameSite = (process.env.COOKIE_SAMESITE ?? 'strict').toLowerCase();
const cookieSameSite = (['strict', 'lax', 'none'].includes(rawSameSite) ? rawSameSite : 'strict') as
  | 'strict'
  | 'lax'
  | 'none';
export const cookieOptions = {
  httpOnly: true as const,
  secure: cookieSameSite === 'none' ? true : env.isProd,
  sameSite: cookieSameSite,
  path: '/',
};

export const ACCESS_COOKIE = 'icmp_access';
export const REFRESH_COOKIE = 'icmp_refresh';
// Cookie minted by the Student Portal backend, sent on student-facing requests.
export const STUDENT_ACCESS_COOKIE = 'student_access';
