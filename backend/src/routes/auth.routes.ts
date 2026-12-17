import { parseRegistrationFiles } from '../middleware/registration-files';
import { Router } from 'express';
import { AuthController } from '../controllers/auth.controller';
import { validateRequest } from '../middleware/validation.middleware';
import {
  authLimiter,
  forgotPasswordLimiter,
} from '../middleware/rateLimiter.middleware';
import { authenticate } from '../middleware/auth.middleware';
import {
  registerSchema,
  loginSchema,
  refreshTokenSchema,
  resetPasswordRequestSchema,
  resetPasswordConfirmSchema,
  googleAuthSchema,
  emailVerificationConfirmSchema,
} from '../validators/auth.validator';

const router = Router();

router.post(
  '/register',
  authLimiter,
  parseRegistrationFiles,
  validateRequest(registerSchema),
  AuthController.register
);
router.post(
  '/login',
  authLimiter,
  validateRequest(loginSchema),
  AuthController.login
);
router.post(
  '/google',
  authLimiter,
  validateRequest(googleAuthSchema),
  AuthController.googleLogin
);
router.post(
  '/email-verification/request',
  authenticate,
  forgotPasswordLimiter,
  AuthController.requestEmailVerification
);
router.post(
  '/email-verification/confirm',
  authenticate,
  authLimiter,
  validateRequest(emailVerificationConfirmSchema),
  AuthController.confirmEmailVerification
);
router.post(
  '/forgot-password',
  forgotPasswordLimiter,
  validateRequest(resetPasswordRequestSchema),
  AuthController.forgotPassword
);
router.post(
  '/reset-password',
  authLimiter,
  validateRequest(resetPasswordConfirmSchema),
  AuthController.resetPassword
);
router.post(
  '/refresh-token',
  authLimiter,
  validateRequest(refreshTokenSchema),
  AuthController.refreshToken
);
router.post(
  '/logout',
  validateRequest(refreshTokenSchema),
  AuthController.logout
);
router.post('/logout-all', authenticate, AuthController.logoutAll);

export default router;
