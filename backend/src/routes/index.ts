import { Router } from 'express';
import { env } from '../config/env';
import { requireAuth, requireRole } from '../middleware/auth';
import { requireStudent } from '../middleware/studentAuth';
import { asyncHandler } from '../utils/asyncHandler';
import * as studentApp from '../controllers/studentApplicationController';
import * as studentDoc from '../controllers/studentDocumentController';
import authRoutes from './authRoutes';
import testRoutes from './testRoutes';
import advertisementRoutes from './advertisementRoutes';
import applicationRoutes from './applicationRoutes';
import emailRoutes from './emailRoutes';
import notificationRoutes from './notificationRoutes';
import reportRoutes from './reportRoutes';
import dashboardRoutes from './dashboardRoutes';
import departmentRoutes from './departmentRoutes';
import instituteRoutes from './instituteRoutes';
import feedbackRoutes from './feedbackRoutes';

const router = Router();

// Public-ish auth router (login/refresh public; me/logout self-guard).
router.use('/auth', authRoutes);

// DEV-ONLY: email test harness (POST /api/test/email). Never mounted in prod.
if (!env.isProd) {
  router.use('/test', testRoutes);
}

// Student-authenticated writes to the TEC-owned applications collection.
// Registered BEFORE the officer-only protectedRouter; only these exact
// method+path pairs are handled here — GET /applications and the officer
// action routes fall through to the internship_cell router below.
router.post('/applications', requireStudent, asyncHandler(studentApp.create));
router.delete('/applications/:id', requireStudent, asyncHandler(studentApp.withdraw));
router.get('/applications/:id/documents/:type', requireStudent, asyncHandler(studentDoc.download));

// Every other route requires an authenticated internship_cell user. Role
// isolation enforced here so no protected router can forget it.
const protectedRouter = Router();
protectedRouter.use(requireAuth, requireRole('internship_cell'));
protectedRouter.use('/dashboard', dashboardRoutes);
protectedRouter.use('/departments', departmentRoutes);
protectedRouter.use('/institutes', instituteRoutes);
protectedRouter.use('/advertisements', advertisementRoutes);
protectedRouter.use('/applications', applicationRoutes);
protectedRouter.use('/emails', emailRoutes);
protectedRouter.use('/feedback', feedbackRoutes);
protectedRouter.use('/notifications', notificationRoutes);
protectedRouter.use('/reports', reportRoutes);

router.use(protectedRouter);

export default router;
