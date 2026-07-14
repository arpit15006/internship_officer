import { Router } from 'express';
import { emailLogQuerySchema, sendEmailSchema } from '@icmp/shared';
import * as ctrl from '../controllers/emailController';
import { validate } from '../middleware/validate';
import { asyncHandler } from '../utils/asyncHandler';

const router = Router();

router.post('/send', validate(sendEmailSchema), asyncHandler(ctrl.send));
router.get('/logs', validate(emailLogQuerySchema, 'query'), asyncHandler(ctrl.logs));

export default router;
