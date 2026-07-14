import type { Request, Response, NextFunction } from 'express';
import { ACCESS_COOKIE } from '../config/env';
import { verifyAccessToken } from '../utils/auth';
import { ForbiddenError, UnauthorizedError } from '../utils/errors';
import type { ActorContext } from '../services/context';

/** Verify the access-token cookie and attach the decoded payload to req.user. */
export function requireAuth(req: Request, _res: Response, next: NextFunction) {
  const token = req.cookies?.[ACCESS_COOKIE];
  if (!token) throw new UnauthorizedError();
  try {
    req.user = verifyAccessToken(token);
    next();
  } catch {
    throw new UnauthorizedError('Session expired');
  }
}

/**
 * Enforce role isolation. Applied to EVERY non-auth route. The portal has a
 * single role; any token without it is rejected.
 */
export function requireRole(role: 'internship_cell') {
  return (req: Request, _res: Response, next: NextFunction) => {
    if (!req.user) throw new UnauthorizedError();
    if (req.user.role !== role) throw new ForbiddenError();
    next();
  };
}

/** Build an ActorContext from the authenticated request (user + IP). */
export function actorFrom(req: Request): ActorContext {
  if (!req.user) throw new UnauthorizedError();
  const ip =
    (req.headers['x-forwarded-for'] as string)?.split(',')[0]?.trim() ||
    req.socket.remoteAddress ||
    'unknown';
  return { userId: req.user.sub, userName: req.user.name, ip };
}
