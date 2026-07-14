import { Router } from 'express';
import { dashboard } from '../controllers/dashboardController';
import { asyncHandler } from '../utils/asyncHandler';

const router = Router();
router.get('/', asyncHandler(dashboard));
export default router;
