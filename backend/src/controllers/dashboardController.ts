import type { Request, Response } from 'express';
import { getDashboard } from '../services/dashboardService';
import { ok } from '../utils/http';

export async function dashboard(_req: Request, res: Response) {
  return ok(res, await getDashboard());
}
