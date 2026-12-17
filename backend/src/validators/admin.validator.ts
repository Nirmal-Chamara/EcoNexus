import { z } from 'zod';

export const userQuerySchema = z.object({
  query: z.object({
    search: z.string().optional(),
    role: z.enum(['USER', 'COLLECTOR', 'RECYCLING_CENTER', 'ADMIN']).optional(),
    status: z
      .enum(['ACTIVE', 'PENDING_VERIFICATION', 'REJECTED', 'SUSPENDED'])
      .optional(),
    page: z.string().regex(/^\d+$/).optional().transform(Number),
    limit: z.string().regex(/^\d+$/).optional().transform(Number),
  }),
});

export const updateUserStatusSchema = z.object({
  params: z.object({
    id: z.string().uuid('Invalid user ID'),
  }),
  body: z
    .object({
      status: z.enum(['ACTIVE', 'PENDING_VERIFICATION', 'SUSPENDED']),
      reason: z
        .string()
        .trim()
        .min(1, 'A reason is required for account status changes')
        .max(500),
    })
    .superRefine((body, context) => {
      if (body.status === 'SUSPENDED' && !body.reason) {
        context.addIssue({
          code: z.ZodIssueCode.custom,
          path: ['reason'],
          message: 'A reason is required when suspending an account',
        });
      }
    })
    .strict(),
});

export const adminUserIdSchema = z.object({
  params: z.object({
    id: z.string().uuid('Invalid user ID'),
  }),
});

export const verificationQuerySchema = z.object({
  query: z.object({
    status: z.enum(['PENDING', 'APPROVED', 'REJECTED']).optional(),
    page: z.string().regex(/^\d+$/).optional().transform(Number),
    limit: z.string().regex(/^\d+$/).optional().transform(Number),
  }),
});

export const processVerificationSchema = z.object({
  params: z.object({
    id: z.string().uuid('Invalid verification ID'),
  }),
  body: z
    .object({
      status: z.enum(['APPROVED', 'REJECTED']),
      evidence_version: z.string().uuid().optional(),
      review_note: z.string().trim().max(500).optional(),
    })
    .superRefine((body, context) => {
      if (body.status === 'REJECTED' && !body.review_note) {
        context.addIssue({
          code: z.ZodIssueCode.custom,
          path: ['review_note'],
          message: 'A reason is required when rejecting a verification request',
        });
      }
    })
    .strict(),
});

const categoryRuleFields = {
  points_per_kg: z.number().min(0).max(100000).optional(),
  estimated_value_per_kg: z.number().min(0).max(1000000).optional(),
  co2_saved_per_kg: z.number().min(0).max(1000).optional(),
  landfill_saved_per_kg: z.number().min(0).max(100).optional(),
  completion_multiplier: z.number().min(0).max(100).optional(),
};

export const createCategorySchema = z.object({
  body: z
    .object({
      name: z.string().trim().min(2).max(100),
      description: z.string().trim().max(500).optional(),
      icon: z.string().trim().max(50).optional(),
      sort_order: z.number().int().min(0).max(10000).optional(),
      is_active: z.boolean().optional(),
      ...categoryRuleFields,
    })
    .strict(),
});

export const updateCategorySchema = z.object({
  params: z.object({
    id: z.string().regex(/^\d+$/, 'Invalid category ID'),
  }),
  body: z
    .object({
      name: z.string().trim().min(2).max(100).optional(),
      description: z.string().trim().max(500).optional(),
      icon: z.string().trim().max(50).optional(),
      sort_order: z.number().int().min(0).max(10000).optional(),
      is_active: z.boolean().optional(),
      ...categoryRuleFields,
    })
    .strict(),
});

export const updateRewardRuleSchema = z.object({
  params: z.object({
    categoryId: z.string().regex(/^\d+$/, 'Invalid category ID'),
  }),
  body: z
    .object({
      ...categoryRuleFields,
      is_active: z.boolean().optional(),
    })
    .strict(),
});

export const flaggedListingQuerySchema = z.object({
  query: z.object({
    status: z.enum(['PENDING', 'DISMISSED', 'REMOVED']).optional(),
    page: z.string().regex(/^\d+$/).optional().transform(Number),
    limit: z.string().regex(/^\d+$/).optional().transform(Number),
  }),
});

export const moderateFlagSchema = z.object({
  params: z.object({
    id: z.string().uuid('Invalid flag ID'),
  }),
  body: z
    .object({
      action: z.enum(['DISMISS', 'REMOVE_LISTING']),
      review_note: z.string().trim().max(500).optional(),
    })
    .superRefine((body, context) => {
      if (body.action === 'REMOVE_LISTING' && !body.review_note) {
        context.addIssue({
          code: z.ZodIssueCode.custom,
          path: ['review_note'],
          message: 'A review note is required when removing a flagged listing',
        });
      }
    })
    .strict(),
});

export const updateSettingsSchema = z.object({
  body: z
    .object({
      settings: z
        .array(
          z.object({
            key: z.string().trim().min(1).max(100),
            value: z.unknown(),
          })
        )
        .min(1, 'At least one setting update is required'),
    })
    .strict(),
});

export const reportsQuerySchema = z.object({
  query: z.object({
    period: z.enum(['week', 'month', 'quarter']).optional(),
  }),
});
