import { Router } from 'express';
import { coordinatorFeedbackSchema, studentFeedbackSchema } from '@icmp/shared';
import * as ctrl from '../controllers/feedbackController';
import { validate } from '../middleware/validate';
import { asyncHandler } from '../utils/asyncHandler';

const router = Router();

router.get('/interning-students', asyncHandler(ctrl.interningStudents));
router.get('/coordinator-recipients', asyncHandler(ctrl.coordinatorRecipients));
router.post('/coordinator', validate(coordinatorFeedbackSchema), asyncHandler(ctrl.sendCoordinator));
router.post('/students', validate(studentFeedbackSchema), asyncHandler(ctrl.sendStudents));

export default router;
