import { Router } from 'express';
import { emailLogQuerySchema, saveEmailTemplateSchema } from '@icmp/shared';
import * as ctrl from '../controllers/emailController';
import { validate } from '../middleware/validate';
import { asyncHandler } from '../utils/asyncHandler';

const router = Router();

router.get('/logs', validate(emailLogQuerySchema, 'query'), asyncHandler(ctrl.logs));

// Emails → Templates: the officer-edited text every outgoing mail uses.
router.get('/templates', asyncHandler(ctrl.listTemplates));
router.put('/templates/:key', validate(saveEmailTemplateSchema), asyncHandler(ctrl.saveTemplate));
router.delete('/templates/:key', asyncHandler(ctrl.resetTemplate));
router.post('/templates/:key/preview', validate(saveEmailTemplateSchema), asyncHandler(ctrl.previewTemplate));

export default router;
