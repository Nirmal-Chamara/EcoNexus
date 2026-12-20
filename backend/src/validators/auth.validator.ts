import { z } from 'zod';
import { phoneSchema } from './contact.validator';

export const userRoleSchema = z.enum([
  'USER',
  'COLLECTOR',
  'RECYCLING_CENTER',
  'ADMIN',
]);
export const publicEnrollmentRoleSchema = z.enum([
  'USER',
  'COLLECTOR',
  'RECYCLING_CENTER',
]);

export const registerSchema = z.object({
  body: z
    .object({
      name: z
        .string()
        .trim()
        .min(2, 'Name must be at least 2 characters long')
        .max(100),
      email: z.string().email('Invalid email address'),
      password: z
        .string()
        .min(8, 'Password must be at least 8 characters')
        .regex(/[A-Z]/, 'Password must contain at least one uppercase letter')
        .regex(/[a-z]/, 'Password must contain at least one lowercase letter')
        .regex(/[0-9]/, 'Password must contain at least one number'),
      phone: phoneSchema.optional(),
      role: publicEnrollmentRoleSchema.default('USER'),
      pickupAddress: z.string().trim().min(5).max(300).optional(),
      permitNumber: z.string().trim().min(1).max(100).optional(),
      organizationName: z.string().trim().min(2).max(150).optional(),
    })
    .superRefine((body, ctx) => {
      if (
        (body.role === 'COLLECTOR' || body.role === 'RECYCLING_CENTER') &&
        !body.organizationName
      ) {
        ctx.addIssue({
          code: z.ZodIssueCode.custom,
          path: ['organizationName'],
          message: 'Organization name is required for partner registration',
        });
      }
    }),
});

export const loginSchema = z.object({
  body: z.object({
    email: z.string().email('Invalid email address'),
    password: z.string().min(1, 'Password is required'),
  }),
});

export const refreshTokenSchema = z.object({
  body: z.object({
    refreshToken: z.string().min(1, 'Refresh token is required'),
  }),
});

export const resetPasswordRequestSchema = z.object({
  body: z.object({
    email: z.string().email('Invalid email address'),
  }),
});
export const emailVerificationConfirmSchema = z.object({
  body: z
    .object({
      token: z
        .string()
        .trim()
        .regex(
          /^[a-fA-F0-9]{64}$/,
          'Enter the verification code from your email'
        ),
    })
    .strict(),
});

export const resetPasswordConfirmSchema = z.object({
  body: z.object({
    token: z.string().min(1, 'Reset token is required'),
    newPassword: z
      .string()
      .min(8, 'Password must be at least 8 characters')
      .regex(/[A-Z]/, 'Password must contain at least one uppercase letter')
      .regex(/[a-z]/, 'Password must contain at least one lowercase letter')
      .regex(/[0-9]/, 'Password must contain at least one number'),
  }),
});

export const forgotPasswordSchema = resetPasswordRequestSchema;

export const googleAuthRoleSchema = z
  .preprocess((val) => {
    if (typeof val === 'string') {
      const upper = val.toUpperCase();
      if (upper === 'CENTER') return 'RECYCLING_CENTER';
      return upper;
    }
    return val;
  }, publicEnrollmentRoleSchema)
  .optional()
  .default('USER');

export const googleAuthSchema = z.object({
  body: z.object({
    idToken: z.string().min(1, 'Google ID token is required'),
    nonce: z.string().min(16).max(128).optional(),
    role: googleAuthRoleSchema,
  }),
});

export type RegisterInput = z.infer<typeof registerSchema>['body'];
export type LoginInput = z.infer<typeof loginSchema>['body'];
export type RefreshTokenInput = z.infer<typeof refreshTokenSchema>['body'];
export type GoogleAuthInput = z.infer<typeof googleAuthSchema>['body'];
