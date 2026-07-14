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

  jwt: {
    accessSecret: required('JWT_ACCESS_SECRET', 'dev_access_secret_change_me'),
    refreshSecret: required('JWT_REFRESH_SECRET', 'dev_refresh_secret_change_me'),
    accessTtl: process.env.ACCESS_TOKEN_TTL ?? '15m',
    refreshTtl: process.env.REFRESH_TOKEN_TTL ?? '7d',
  },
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
    host: process.env.SMTP_HOST ?? '',
    port: process.env.SMTP_PORT ? parseInt(process.env.SMTP_PORT, 10) : 0,
    user: process.env.SMTP_USER ?? '',
    pass: process.env.SMTP_PASS ?? '',
    from: process.env.EMAIL_FROM ?? 'Internship Cell <no-reply@icmp.local>',
    // Authority/coordinator address that shortlisted applications are forwarded to.
    coordinator: process.env.COORDINATOR_EMAIL ?? 'coordinator@icmp.local',
  },
};

// Cookie config derived from env — Secure only in prod (localhost is http).
export const cookieOptions = {
  httpOnly: true as const,
  secure: env.isProd,
  sameSite: 'strict' as const,
  path: '/',
};

export const ACCESS_COOKIE = 'icmp_access';
export const REFRESH_COOKIE = 'icmp_refresh';
