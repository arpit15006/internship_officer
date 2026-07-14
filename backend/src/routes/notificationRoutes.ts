import { Router } from 'express';
import { notificationQuerySchema, paramsWithId } from '@icmp/shared';
import * as ctrl from '../controllers/notificationController';
import { validate } from '../middleware/validate';
import { asyncHandler } from '../utils/asyncHandler';

const router = Router();

router.get('/', validate(notificationQuerySchema, 'query'), asyncHandler(ctrl.list));
router.patch('/read-all', asyncHandler(ctrl.markAllRead));
router.patch('/:id/read', validate(paramsWithId, 'params'), asyncHandler(ctrl.markRead));

export default router;
