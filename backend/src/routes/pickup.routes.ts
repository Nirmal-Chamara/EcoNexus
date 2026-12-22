import { Router } from 'express';
import { PickupController } from '../controllers/pickup.controller';
import {
  authenticate,
  authorize,
  requireActive,
} from '../middleware/auth.middleware';
import { validateRequest } from '../middleware/validation.middleware';
import {
  createPickupRequestSchema,
  nearbyPickupQuerySchema,
  updatePickupStatusSchema,
  pickupIdParamSchema,
  verifyWeighPickupSchema,
} from '../validators/pickup.validator';

const router = Router();
router.use(authenticate, requireActive);

// 1. User creates a pickup request
router.post(
  '/request',
  authorize('USER', 'ADMIN'),
  validateRequest(createPickupRequestSchema),
  PickupController.createRequest
);

router.get('/open', authorize('COLLECTOR', 'ADMIN'), PickupController.getOpen);

// 2. Collector searches nearby open requests
router.get(
  '/nearby',
  authorize('COLLECTOR', 'ADMIN'),
  validateRequest(nearbyPickupQuerySchema),
  PickupController.getNearby
);

// 3. User views their own pickup requests
router.get('/my', PickupController.getMyPickups);

// 3b. Recommended collectors near given GPS coordinates
router.get(
  '/recommended',
  authenticate,
  PickupController.getRecommended
);

// 4. Get specific pickup request details
router.get(
  '/:id',
  validateRequest(pickupIdParamSchema),
  PickupController.getById
);

// 4b. Retrieve ranked suggested collectors for a pickup request
router.get(
  '/:id/suggested-collectors',
  authenticate,
  validateRequest(pickupIdParamSchema),
  PickupController.getSuggestedCollectors
);

// 5. Collector accepts an open pickup request
router.post(
  '/:id/accept',
  authorize('COLLECTOR', 'ADMIN'),
  validateRequest(pickupIdParamSchema),
  (_req,res)=>{res.status(409).json({message:'Both parties must confirm the call in Discussions.'})}
);

// 6. Collector updates status (e.g., IN_TRANSIT, COMPLETED)
router.put(
  '/:id/status',
  authorize('COLLECTOR', 'ADMIN'),
  validateRequest(updatePickupStatusSchema),
  PickupController.updateStatus
);

// 7. Collector verifies citizen handshake PIN and records scale weight
router.post(
  '/:id/verify-weigh',
  authenticate,
  authorize('COLLECTOR', 'ADMIN'),
  validateRequest(verifyWeighPickupSchema),
  PickupController.verifyWeigh
);

export default router;
