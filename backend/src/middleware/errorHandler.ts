import type { Request, Response, NextFunction } from 'express';
import type { ApiError } from '@icmp/shared';
import { GENERIC_ERROR_MESSAGE } from '@icmp/shared';
import { AppError } from '../utils/errors';
import { logger } from '../config/logger';

export function notFoundHandler(_req: Request, res: Response) {
  const body: ApiError = { success: false, message: 'Route not found' };
  // `error` mirrors `message` so cross-portal SPA clients (which read `error`)
  // get the same text; `message` is retained for TEC's own frontend.
  res.status(404).json({ ...body, error: body.message });
}

/**
 * Central error handler. Operational AppErrors return their message + status.
 * Everything else (programmer errors, DB errors, etc.) is logged in full to
 * Winston and the client only ever receives a generic message — no stack traces,
 * no DB/Mongo internals leak to the frontend.
 */
export function errorHandler(
  err: unknown,
  req: Request,
  res: Response,
  _next: NextFunction,
) {
  if (err instanceof AppError) {
    const body: ApiError = { success: false, message: err.message };
    if (err.fieldErrors) body.errors = err.fieldErrors;
    if (err.statusCode >= 500) {
      logger.error('operational 5xx', { err, path: req.path });
    }
    return res.status(err.statusCode).json({ ...body, error: body.message });
  }

  logger.error('unhandled error', {
    message: err instanceof Error ? err.message : String(err),
    stack: err instanceof Error ? err.stack : undefined,
    path: req.path,
    method: req.method,
  });

  const body: ApiError = { success: false, message: GENERIC_ERROR_MESSAGE };
  return res.status(500).json({ ...body, error: body.message });
}
