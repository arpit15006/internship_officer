import type { Request, Response } from 'express';
import {
  createStudentApplication,
  withdrawStudentApplication,
} from '../services/studentApplicationService';
import { studentActorFrom } from '../middleware/studentAuth';
import { UnauthorizedError } from '../utils/errors';

// POST /api/applications  (student-authenticated)
export async function create(req: Request, res: Response) {
  if (!req.studentAuth) throw new UnauthorizedError();
  const actor = studentActorFrom(req);
  const data = await createStudentApplication(req.studentAuth.sub, req.body ?? {}, actor);
  res.status(201).json({ success: true, data });
}

// DELETE /api/applications/:id  (student-authenticated)
export async function withdraw(req: Request, res: Response) {
  if (!req.studentAuth) throw new UnauthorizedError();
  const actor = studentActorFrom(req);
  await withdrawStudentApplication(req.studentAuth.sub, req.params.id, actor);
  res.json({ success: true });
}
