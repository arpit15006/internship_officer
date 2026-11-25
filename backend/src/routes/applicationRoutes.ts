import { Router } from 'express';
import {
  applicationQuerySchema,
  bulkRejectSchema,
  bulkShortlistSchema,
  bulkUndoRejectSchema,
  paramsWithId,
  rejectSchema,
  roundCompleteSchema,
  shortlistSchema,
  interviewCompleteSchema,
  readyToJoinSchema,
  terminateSchema,
  completeInternshipSchema,
} from '@icmp/shared';
import * as ctrl from '../controllers/applicationController';
import * as resume from '../controllers/resumeController';
import { validate } from '../middleware/validate';
import { resumeUpload } from '../middleware/upload';
import { asyncHandler } from '../utils/asyncHandler';

const router = Router();

// Bulk endpoints first (avoid clashing with /:id).
router.post('/bulk-shortlist', validate(bulkShortlistSchema), asyncHandler(ctrl.bulkShortlist));
router.post('/bulk-undo-reject', validate(bulkUndoRejectSchema), asyncHandler(ctrl.bulkUndoReject));
router.post('/bulk-reject', validate(bulkRejectSchema), asyncHandler(ctrl.bulkReject));

router.get('/', validate(applicationQuerySchema, 'query'), asyncHandler(ctrl.list));
router.get('/:id', validate(paramsWithId, 'params'), asyncHandler(ctrl.getOne));

router.post(
  '/:id/shortlist',
  validate(paramsWithId, 'params'),
  validate(shortlistSchema),
  asyncHandler(ctrl.shortlist),
);
router.post(
  '/:id/reject',
  validate(paramsWithId, 'params'),
  validate(rejectSchema),
  asyncHandler(ctrl.reject),
);
router.post('/:id/undo-reject', validate(paramsWithId, 'params'), asyncHandler(ctrl.undoReject));
router.post(
  '/:id/interview-complete',
  validate(paramsWithId, 'params'),
  validate(interviewCompleteSchema),
  asyncHandler(ctrl.interviewComplete),
);
router.post('/:id/mark-joined', validate(paramsWithId, 'params'), asyncHandler(ctrl.markJoined));
router.post(
  '/:id/terminate',
  validate(paramsWithId, 'params'),
  validate(terminateSchema),
  asyncHandler(ctrl.terminate),
);
router.post(
  '/:id/complete-internship',
  validate(paramsWithId, 'params'),
  validate(completeInternshipSchema),
  asyncHandler(ctrl.completeInternship),
);
router.post(
  '/:id/ready-to-join',
  validate(paramsWithId, 'params'),
  validate(readyToJoinSchema),
  asyncHandler(ctrl.readyToJoin),
);
router.post(
  '/:id/round-complete',
  validate(paramsWithId, 'params'),
  validate(roundCompleteSchema),
  asyncHandler(ctrl.roundComplete),
);

// Resume upload/download
router.get('/:id/resume', validate(paramsWithId, 'params'), asyncHandler(resume.download));
router.post(
  '/:id/resume',
  validate(paramsWithId, 'params'),
  resumeUpload.single('resume'),
  asyncHandler(resume.upload),
);

export default router;
