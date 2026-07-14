import { Router } from 'express';
import { loginSchema, changePasswordSchema } from '@icmp/shared';
import * as ctrl from '../controllers/authController';
import { validate } from '../middleware/validate';
import { requireAuth, requireRole } from '../middleware/auth';
import { authLimiter } from '../middleware/rateLimit';
import { asyncHandler } from '../utils/asyncHandler';

const router = Router();

router.post('/login', authLimiter, validate(loginSchema), asyncHandler(ctrl.login));
router.post('/refresh', asyncHandler(ctrl.refresh));
router.post('/logout', requireAuth, requireRole('internship_cell'), asyncHandler(ctrl.logout));
router.get('/me', requireAuth, requireRole('internship_cell'), asyncHandler(ctrl.me));
router.post(
  '/change-password',
  requireAuth,
  requireRole('internship_cell'),
  validate(changePasswordSchema),
  asyncHandler(ctrl.changePassword),
);

export default router;
