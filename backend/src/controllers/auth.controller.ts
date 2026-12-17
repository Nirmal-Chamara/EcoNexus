import { Request, Response, NextFunction } from 'express';
import { AuthService } from '../services/auth.service';
import { AppError } from '../utils/AppError';
import { EmailChallengeService } from '../services/email-challenge.service';

export class AuthController {
  static async requestEmailVerification(
    req: Request,
    res: Response,
    next: NextFunction
  ): Promise<void> {
    try {
      if (!req.user) throw new AppError(401, 'Unauthorized', 'UNAUTHORIZED');
      await EmailChallengeService.requestVerification(req.user.id);
      res.status(202).json({
        message: 'If verification is needed, an email is queued for delivery.',
      });
    } catch (error) {
      next(error);
    }
  }
  static async confirmEmailVerification(
    req: Request,
    res: Response,
    next: NextFunction
  ): Promise<void> {
    try {
      if (!req.user) throw new AppError(401, 'Unauthorized', 'UNAUTHORIZED');
      await EmailChallengeService.confirm(req.user.id, req.body.token);
      res
        .status(200)
        .json({ message: 'Email verified. Refresh your profile to continue.' });
    } catch (error) {
      next(error);
    }
  }
  static async forgotPassword(
    req: Request,
    res: Response,
    next: NextFunction
  ): Promise<void> {
    try {
      await AuthService.requestPasswordReset(req.body.email);
      res.status(202).json({
        message:
          'If this account supports password recovery, instructions will be emailed.',
      });
    } catch (error) {
      if (error instanceof AppError && error.code === 'EMAIL_NOT_CONFIGURED') {
        next(error);
        return;
      }
      // A per-account enqueue failure must not reveal whether the email exists.
      console.error('Password recovery request could not be queued');
      res
        .status(202)
        .json({
          message:
            'If this account supports password recovery, instructions will be emailed.',
        });
    }
  }

  static async resetPassword(
    req: Request,
    res: Response,
    next: NextFunction
  ): Promise<void> {
    try {
      await AuthService.resetPassword(req.body.token, req.body.newPassword);
      res
        .status(200)
        .json({ message: 'Password reset successfully. Please sign in.' });
    } catch (error) {
      next(error);
    }
  }

  /**
   * POST /api/auth/google
   */
  static async googleLogin(
    req: Request,
    res: Response,
    next: NextFunction
  ): Promise<void> {
    try {
      const result = await AuthService.loginWithGoogle(req.body);
      res.status(200).json({
        message: 'Google authentication successful',
        data: result,
      });
    } catch (error) {
      next(error);
    }
  }

  /**
   * POST /api/auth/register
   */
  static async register(
    req: Request,
    res: Response,
    next: NextFunction
  ): Promise<void> {
    try {
      const result = await AuthService.register(
        req.body,
        Array.isArray(req.files) ? req.files : []
      );
      res.status(201).json({
        message: 'User registered successfully',
        data: result,
      });
    } catch (error) {
      next(error);
    }
  }

  /**
   * POST /api/auth/login
   */
  static async login(
    req: Request,
    res: Response,
    next: NextFunction
  ): Promise<void> {
    try {
      const result = await AuthService.login(req.body);
      res.status(200).json({
        message: 'Login successful',
        data: result,
      });
    } catch (error) {
      next(error);
    }
  }

  /**
   * POST /api/auth/refresh-token
   */
  static async refreshToken(
    req: Request,
    res: Response,
    next: NextFunction
  ): Promise<void> {
    try {
      const { refreshToken } = req.body;
      const result = await AuthService.rotateRefreshToken(refreshToken);
      res.status(200).json({
        message: 'Tokens rotated successfully',
        data: result,
      });
    } catch (error) {
      next(error);
    }
  }

  /**
   * POST /api/auth/logout
   */
  static async logout(
    req: Request,
    res: Response,
    next: NextFunction
  ): Promise<void> {
    try {
      const { refreshToken } = req.body;
      if (refreshToken) {
        await AuthService.revokeSession(refreshToken);
      }
      res.status(200).json({
        message: 'Logged out successfully',
      });
    } catch (error) {
      next(error);
    }
  }

  /**
   * POST /api/auth/logout-all
   */
  static async logoutAll(
    req: Request,
    res: Response,
    next: NextFunction
  ): Promise<void> {
    try {
      if (!req.user) {
        throw new AppError(401, 'Unauthorized', 'UNAUTHORIZED');
      }
      await AuthService.revokeAllUserSessions(req.user.id);
      res.status(200).json({
        message: 'All user sessions revoked successfully',
      });
    } catch (error) {
      next(error);
    }
  }
}
