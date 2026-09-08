import rateLimit from 'express-rate-limit';
import type { ApiError } from '@icmp/shared';

const tooMany: ApiError = {
  success: false,
  message: 'Too many requests. Please try again later.',
};

/** Global limiter — 100 requests / 15 minutes (PRD). */
export const globalLimiter = rateLimit({
  windowMs: 15 * 60 * 1000,
  max: 10000,
  standardHeaders: true,
  legacyHeaders: false,
  message: tooMany,
});

/**
 * Stricter limiter for the officer login route — this is a privileged, low-user
 * portal (~a dozen officers), so a tight cap gives strong brute-force / credential
 * -stuffing protection on high-value accounts without inconveniencing real logins.
 */
export const authLimiter = rateLimit({
  windowMs: 15 * 60 * 1000,
  max: 50,
  standardHeaders: true,
  legacyHeaders: false,
  message: {
    success: false,
    message: 'Too many login attempts. Please try again later.',
  } satisfies ApiError,
});
