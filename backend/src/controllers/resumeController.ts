import path from 'path';
import fs from 'fs';
import type { Request, Response } from 'express';
import { repos } from '../repositories';
import { RESUME_DIR } from '../middleware/upload';
import { NotFoundError } from '../utils/errors';
import { ok } from '../utils/http';

/**
 * Stream a resume through an authenticated route. Files live OUTSIDE any served
 * folder; the only way to fetch one is via this guarded endpoint.
 */
export async function download(req: Request, res: Response) {
  const app = await repos.applications.findById(req.params.id);
  if (!app || !app.resume) throw new NotFoundError('Resume');

  const filePath = path.join(RESUME_DIR, app.resume.fileName);
  // Prevent path traversal — resolved path must stay inside RESUME_DIR.
  if (!filePath.startsWith(RESUME_DIR) || !fs.existsSync(filePath)) {
    throw new NotFoundError('Resume');
  }

  res.setHeader('Content-Type', app.resume.mimeType);
  res.setHeader(
    'Content-Disposition',
    `inline; filename="${app.resume.originalName.replace(/"/g, '')}"`,
  );
  fs.createReadStream(filePath).pipe(res);
}

/** Upload/replace a resume for an application. */
export async function upload(req: Request, res: Response) {
  const app = await repos.applications.findById(req.params.id);
  if (!app) throw new NotFoundError('Application');
  if (!req.file) throw new NotFoundError('File');

  const resume = {
    fileName: req.file.filename,
    originalName: req.file.originalname,
    mimeType: req.file.mimetype,
    sizeBytes: req.file.size,
    uploadedAt: new Date().toISOString(),
  };
  const updated = await repos.applications.update(app.id, { resume });
  return ok(res, updated, 'Resume uploaded');
}
