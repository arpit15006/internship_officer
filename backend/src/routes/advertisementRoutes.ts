import { Router } from 'express';
import {
  advertisementQuerySchema,
  createAdvertisementSchema,
  paramsWithId,
  updateAdvertisementSchema,
} from '@icmp/shared';
import * as ctrl from '../controllers/advertisementController';
import { validate } from '../middleware/validate';
import { asyncHandler } from '../utils/asyncHandler';

const router = Router();

router.get('/', validate(advertisementQuerySchema, 'query'), asyncHandler(ctrl.list));
router.get('/:id', validate(paramsWithId, 'params'), asyncHandler(ctrl.getOne));
router.post('/', validate(createAdvertisementSchema), asyncHandler(ctrl.create));
router.patch(
  '/:id',
  validate(paramsWithId, 'params'),
  validate(updateAdvertisementSchema),
  asyncHandler(ctrl.update),
);
router.post('/:id/publish', validate(paramsWithId, 'params'), asyncHandler(ctrl.publish));
router.post('/:id/close', validate(paramsWithId, 'params'), asyncHandler(ctrl.close));
router.post('/:id/archive', validate(paramsWithId, 'params'), asyncHandler(ctrl.archive));
router.delete('/:id', validate(paramsWithId, 'params'), asyncHandler(ctrl.remove));

export default router;
