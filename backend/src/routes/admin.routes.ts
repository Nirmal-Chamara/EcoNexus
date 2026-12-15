import { Router } from 'express';
import { AdminController } from '../controllers/admin.controller';
import { authenticate, authorize, requireActive } from '../middleware/auth.middleware';
import { validateRequest } from '../middleware/validation.middleware';
import {
  userQuerySchema,
  adminUserIdSchema,
  updateUserStatusSchema,
  verificationQuerySchema,
  processVerificationSchema,
  createCategorySchema,
  updateCategorySchema,
  updateRewardRuleSchema,
  flaggedListingQuerySchema,
  moderateFlagSchema,
  updateSettingsSchema,
  reportsQuerySchema,
} from '../validators/admin.validator';

const router = Router();

// All routes require ADMIN role and active status
router.use(authenticate, requireActive, authorize('ADMIN'));

router.get('/dashboard', AdminController.getDashboardMetrics);
router.get('/reports', validateRequest(reportsQuerySchema), AdminController.getReports);

router.get('/users', validateRequest(userQuerySchema), AdminController.getUsers);
router.get('/users/:id', validateRequest(adminUserIdSchema), AdminController.getUserById);
router.patch('/users/:id/status', validateRequest(updateUserStatusSchema), AdminController.updateUserStatus);

router.get('/verifications', validateRequest(verificationQuerySchema), AdminController.getVerifications);
router.patch('/verifications/:id/process', validateRequest(processVerificationSchema), AdminController.processVerification);

router.get('/categories', AdminController.getCategories);
router.post('/categories', validateRequest(createCategorySchema), AdminController.createCategory);
router.put('/categories/:id', validateRequest(updateCategorySchema), AdminController.updateCategory);

router.get('/reward-rules', AdminController.getRewardRules);
router.put('/reward-rules/:categoryId', validateRequest(updateRewardRuleSchema), AdminController.updateRewardRule);

router.get('/flagged-listings', validateRequest(flaggedListingQuerySchema), AdminController.getFlaggedListings);
router.patch('/flagged-listings/:id', validateRequest(moderateFlagSchema), AdminController.moderateFlag);

router.get('/settings', AdminController.getSettings);
router.put('/settings', validateRequest(updateSettingsSchema), AdminController.updateSettings);

export default router;
