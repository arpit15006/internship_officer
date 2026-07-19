import type { Request, Response, NextFunction } from 'express';
import jwt from 'jsonwebtoken';
import { env, STUDENT_ACCESS_COOKIE } from '../config/env';
import { ForbiddenError, UnauthorizedError } from '../utils/errors';
import type { ActorContext } from '../services/context';

interface StudentTokenPayload {
  sub: string;
  role: string;
  name: string;
}

/** Extract a bearer token from the Authorization header, if present. */
function bearerToken(req: Request): string | null {
  const h = req.headers.authorization;
  return h && h.startsWith('Bearer ') ? h.slice(7).trim() : null;
}

/**
 * Verify a Student Portal access token signed with the shared
 * STUDENT_JWT_ACCESS_SECRET and require the `student` role. Used only for the
 * cross-portal student-facing routes. Accepts the token from either the
 * `Authorization: Bearer` header (used by the SPA; works when the Student
 * Portal runs on a different machine) or the `student_access` cookie (same-host
 * fallback).
 */
export function requireStudent(req: Request, _res: Response, next: NextFunction) {
  const token = bearerToken(req) ?? req.cookies?.[STUDENT_ACCESS_COOKIE];
  if (!token) throw new UnauthorizedError();
  let payload: StudentTokenPayload;
  try {
    payload = jwt.verify(token, env.studentJwtAccessSecret) as StudentTokenPayload;
  } catch {
    throw new UnauthorizedError('Session expired');
  }
  if (payload.role !== 'student') throw new ForbiddenError();
  req.studentAuth = { sub: payload.sub, role: payload.role, name: payload.name };
  next();
}

/** ActorContext for audit logging from a student-authenticated request. */
export function studentActorFrom(req: Request): ActorContext {
  if (!req.studentAuth) throw new UnauthorizedError();
  const ip =
    (req.headers['x-forwarded-for'] as string)?.split(',')[0]?.trim() ||
    req.socket.remoteAddress ||
    'unknown';
  return { userId: req.studentAuth.sub, userName: req.studentAuth.name, ip };
}
