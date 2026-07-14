import path from 'path';
import fs from 'fs';
import multer from 'multer';
import { randomUUID } from 'crypto';
import { FILE_UPLOAD } from '@icmp/shared';
import { AppError } from '../utils/errors';

/** Resumes are stored OUTSIDE any served/public folder. */
export const RESUME_DIR = path.resolve(process.cwd(), 'storage', 'resumes');
if (!fs.existsSync(RESUME_DIR)) fs.mkdirSync(RESUME_DIR, { recursive: true });

const storage = multer.diskStorage({
  destination: (_req, _file, cb) => cb(null, RESUME_DIR),
  // Rename to a random uuid — original filenames are never used on disk.
  filename: (_req, file, cb) => {
    const ext = path.extname(file.originalname).toLowerCase();
    cb(null, `${randomUUID()}${ext}`);
  },
});

export const resumeUpload = multer({
  storage,
  limits: { fileSize: FILE_UPLOAD.MAX_BYTES, files: 1 },
  fileFilter: (_req, file, cb) => {
    const ext = path.extname(file.originalname).toLowerCase();
    const okExt = (FILE_UPLOAD.ALLOWED_EXTENSIONS as readonly string[]).includes(ext);
    const okMime = (FILE_UPLOAD.ALLOWED_MIME as readonly string[]).includes(file.mimetype);
    if (!okExt || !okMime) {
      return cb(new AppError('Only PDF and DOCX files up to 5MB are allowed', 400));
    }
    cb(null, true);
  },
});
