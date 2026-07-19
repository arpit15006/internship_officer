import type { TokenPayload } from '../utils/auth';

declare global {
  namespace Express {
    interface Request {
      user?: TokenPayload;
      // Set by requireStudent for student-authenticated (cross-portal) routes.
      studentAuth?: { sub: string; role: string; name: string };
    }
  }
}

export {};
