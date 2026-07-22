import { Router } from 'express';
import * as instituteController from '../controllers/instituteController';
import { asyncHandler } from '../utils/asyncHandler';

const router = Router();

// Read-only Admin-owned master data (institute → academic departments).
router.get('/', asyncHandler(instituteController.list));

export default router;
