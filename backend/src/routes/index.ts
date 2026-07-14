import { Router } from 'express';
import { requireAuth, requireRole } from '../middleware/auth';
import authRoutes from './authRoutes';
import advertisementRoutes from './advertisementRoutes';
import applicationRoutes from './applicationRoutes';
import emailRoutes from './emailRoutes';
import notificationRoutes from './notificationRoutes';
import reportRoutes from './reportRoutes';
import dashboardRoutes from './dashboardRoutes';

const router = Router();

// Public-ish auth router (login/refresh public; me/logout self-guard).
router.use('/auth', authRoutes);

// Every other route requires an authenticated internship_cell user. Role
// isolation enforced here so no protected router can forget it.
const protectedRouter = Router();
protectedRouter.use(requireAuth, requireRole('internship_cell'));
protectedRouter.use('/dashboard', dashboardRoutes);
protectedRouter.use('/advertisements', advertisementRoutes);
protectedRouter.use('/applications', applicationRoutes);
protectedRouter.use('/emails', emailRoutes);
protectedRouter.use('/notifications', notificationRoutes);
protectedRouter.use('/reports', reportRoutes);

router.use(protectedRouter);

export default router;
