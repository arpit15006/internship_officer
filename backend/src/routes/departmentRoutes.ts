import { Router } from 'express';
import * as ctrl from '../controllers/departmentController';
import { asyncHandler } from '../utils/asyncHandler';

const router = Router();

// Read-only — departments are owned by the Admin portal; the officer only reads
// them to tag advertisements.
router.get('/', asyncHandler(ctrl.list));

export default router;
