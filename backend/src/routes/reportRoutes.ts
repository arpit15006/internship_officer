import { Router } from 'express';
import { reportQuerySchema } from '@icmp/shared';
import * as ctrl from '../controllers/reportController';
import { validate } from '../middleware/validate';
import { asyncHandler } from '../utils/asyncHandler';

const router = Router();

// JSON previews (PRD report types)
router.get('/applications', validate(reportQuerySchema, 'query'), asyncHandler(ctrl.previewApplications));
router.get('/department', validate(reportQuerySchema, 'query'), asyncHandler(ctrl.previewDepartment));
router.get('/selections', validate(reportQuerySchema, 'query'), asyncHandler(ctrl.previewSelections));
router.get('/final', validate(reportQuerySchema, 'query'), asyncHandler(ctrl.previewFinal));

// Export (Excel/CSV/PDF): /api/reports/:type/export?format=excel
router.get('/:type/export', validate(reportQuerySchema, 'query'), asyncHandler(ctrl.exportReport));

export default router;
