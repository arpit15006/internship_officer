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

/** Stricter limiter for auth — slows brute force / credential stuffing. */
export const authLimiter = rateLimit({
  windowMs: 15 * 60 * 1000,
  max: 1000,
  standardHeaders: true,
  legacyHeaders: false,
  message: {
    success: false,
    message: 'Too many login attempts. Please try again later.',
  } satisfies ApiError,
});
