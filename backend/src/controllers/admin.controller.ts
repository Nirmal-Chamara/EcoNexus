import { Request, Response, NextFunction } from 'express';
import { env } from '../config/env';
import { pool } from '../config/database';
import { AppError } from '../utils/AppError';
import { AccountPolicyService } from '../services/account-policy.service';
import { AdminService, type ReportPeriod } from '../services/admin.service';

const MAX_PAGE_SIZE = 100;

function getPagination(query: Request['query']): {
  page: number;
  limit: number;
  offset: number;
} {
  const requestedPage = Number(query.page);
  const requestedLimit = Number(query.limit);
  const page =
    Number.isInteger(requestedPage) && requestedPage > 0 ? requestedPage : 1;
  const limit =
    Number.isInteger(requestedLimit) && requestedLimit > 0
      ? Math.min(requestedLimit, MAX_PAGE_SIZE)
      : 20;

  return { page, limit, offset: (page - 1) * limit };
}

export class AdminController {
  /**
   * GET /api/admin/users
   */
  static async getUsers(
    req: Request,
    res: Response,
    next: NextFunction
  ): Promise<void> {
    try {
      const { search, role, status, page = 1, limit = 20 } = req.query as any;
      const pagination = getPagination({ page, limit });

      const filters: string[] = [];
      const values: any[] = [];
      let idx = 1;

      if (search) {
        filters.push(`(name ILIKE $${idx} OR email ILIKE $${idx})`);
        values.push(`%${search}%`);
        idx++;
      }
      if (role) {
        filters.push(`role = $${idx++}`);
        values.push(role);
      }
      if (status) {
        filters.push(`status = $${idx++}`);
        values.push(status);
      }

      const whereClause =
        filters.length > 0 ? `WHERE ${filters.join(' AND ')}` : '';

      values.push(pagination.limit, pagination.offset);
      const limitIdx = idx;
      const offsetIdx = idx + 1;

      const query = `
        SELECT id, name, email, phone, role, status, created_at
        FROM users
        ${whereClause}
        ORDER BY created_at DESC
        LIMIT $${limitIdx} OFFSET $${offsetIdx}
      `;

      const result = await pool.query(query, values);

      // Get total count
      const countQuery = `SELECT COUNT(*) FROM users ${whereClause}`;
      const countResult = await pool.query(
        countQuery,
        values.slice(0, idx - 1)
      );
      const total = parseInt(countResult.rows[0].count, 10);

      res.status(200).json({
        message: 'Users retrieved successfully',
        data: result.rows,
        meta: {
          total,
          page: pagination.page,
          limit: pagination.limit,
          totalPages: Math.ceil(total / pagination.limit),
        },
      });
    } catch (error) {
      next(error);
    }
  }

  /**
   * GET /api/admin/users/:id
   * Return a full admin profile plus recent audit activity for the user.
   */
  static async getUserById(
    req: Request,
    res: Response,
    next: NextFunction
  ): Promise<void> {
    try {
      const { id } = req.params;
      const userResult = await pool.query(
        `SELECT id, name, email, phone, role, status, created_at, updated_at
         FROM users
         WHERE id = $1`,
        [id]
      );

      if (userResult.rows.length === 0) {
        throw new AppError(404, 'User not found', 'NOT_FOUND');
      }

      const activityResult = await pool.query(
        `SELECT
           a.id,
           a.action,
           a.target_id,
           a.meta,
           a.created_at,
           a.actor_id,
           COALESCE(actor.name, 'System') AS actor_name
         FROM audit_logs a
         LEFT JOIN users actor ON actor.id = a.actor_id
         WHERE a.target_id = $1
         ORDER BY a.created_at DESC
         LIMIT 20`,
        [id]
      );

      res.status(200).json({
        message: 'User details retrieved successfully',
        data: {
          ...userResult.rows[0],
          activity: activityResult.rows,
        },
      });
    } catch (error) {
      next(error);
    }
  }

  /**
   * PATCH /api/admin/users/:id/status
   */
  static async updateUserStatus(
    req: Request,
    res: Response,
    next: NextFunction
  ): Promise<void> {
    try {
      if (!req.user) throw new AppError(401, 'Unauthorized', 'UNAUTHORIZED');
      const user = await AccountPolicyService.updateStatus(
        req.user.id,
        req.params.id,
        req.body.status,
        req.body.reason
      );
      res
        .status(200)
        .json({ message: `User status updated to ${user.status}`, data: user });
    } catch (error) {
      next(error);
    }
  }
  /**
   * GET /api/admin/verifications
   */
  static async getVerifications(
    req: Request,
    res: Response,
    next: NextFunction
  ): Promise<void> {
    try {
      const { status, page = 1, limit = 20 } = req.query as any;
      const pagination = getPagination({ page, limit });

      let whereClause = '';
      const values: any[] = [];
      let idx = 1;

      if (status) {
        whereClause = `WHERE v.status = $${idx++}`;
        values.push(status);
      }

      values.push(pagination.limit, pagination.offset);
      const limitIdx = idx;
      const offsetIdx = idx + 1;

      const query = `
        SELECT 
          v.id, v.requested_role, v.organization_name, v.registration_no, v.document_url, 
          v.status, v.created_at, (u.email_verified_at IS NOT NULL) AS email_verified,
          u.id as user_id, u.name as user_name, u.email as user_email
        FROM verification_requests v
        JOIN users u ON v.user_id = u.id
        ${whereClause}
        ORDER BY v.created_at DESC
        LIMIT $${limitIdx} OFFSET $${offsetIdx}
      `;

      const result = await pool.query(query, values);

      const countQuery = `SELECT COUNT(*) FROM verification_requests v ${whereClause}`;
      const countResult = await pool.query(
        countQuery,
        values.slice(0, idx - 1)
      );
      const total = parseInt(countResult.rows[0].count, 10);

      res.status(200).json({
        message: 'Verifications retrieved successfully',
        data: result.rows.map(({ email_verified, ...row }) => ({
          ...row,
          emailVerified: env.DEV_SKIP_EMAIL_VERIFICATION || email_verified,
        })),
        meta: {
          total,
          page: pagination.page,
          limit: pagination.limit,
          totalPages: Math.ceil(total / pagination.limit),
        },
      });
    } catch (error) {
      next(error);
    }
  }

  /**
   * PATCH /api/admin/verifications/:id/process
   */
  static async processVerification(
    req: Request,
    res: Response,
    next: NextFunction
  ): Promise<void> {
    try {
      if (!req.user) throw new AppError(401, 'Unauthorized', 'UNAUTHORIZED');
      const memberNo = await AccountPolicyService.processVerification(
        req.user.id,
        req.params.id,
        req.body.status,
        req.body.review_note,
        req.body.evidence_version
      );
      res
        .status(200)
        .json({
          member_no: memberNo,
          message: `Verification request ${req.body.status.toLowerCase()} successfully`,
        });
    } catch (error) {
      next(error);
    }
  }
  /**
   * GET /api/admin/dashboard
   * Consolidated live statistics, pending verifications queue, and material volume flow.
   */
  static async getDashboardMetrics(
    _req: Request,
    res: Response,
    next: NextFunction
  ): Promise<void> {
    try {
      const data = await AdminService.getDashboardMetrics();
      res.status(200).json({
        message: 'Admin dashboard metrics retrieved successfully',
        data,
      });
    } catch (error) {
      next(error);
    }
  }

  /**
   * GET /api/admin/reports
   */
  static async getReports(
    req: Request,
    res: Response,
    next: NextFunction
  ): Promise<void> {
    try {
      const period = (req.query.period as ReportPeriod | undefined) || 'month';
      const data = await AdminService.getReports(period);
      res.status(200).json({
        message: 'Admin reports retrieved successfully',
        data,
      });
    } catch (error) {
      next(error);
    }
  }

  /**
   * GET /api/admin/categories
   */
  static async getCategories(
    _req: Request,
    res: Response,
    next: NextFunction
  ): Promise<void> {
    try {
      const data = await AdminService.listCategoriesWithRules();
      res.status(200).json({
        message: 'Categories retrieved successfully',
        data,
      });
    } catch (error) {
      next(error);
    }
  }

  /**
   * POST /api/admin/categories
   */
  static async createCategory(
    req: Request,
    res: Response,
    next: NextFunction
  ): Promise<void> {
    try {
      if (!req.user) throw new AppError(401, 'Unauthorized', 'UNAUTHORIZED');
      const data = await AdminService.createCategoryWithRule(req.user.id, req.body);
      res.status(201).json({
        message: 'Category created successfully',
        data,
      });
    } catch (error) {
      next(error);
    }
  }

  /**
   * PUT /api/admin/categories/:id
   */
  static async updateCategory(
    req: Request,
    res: Response,
    next: NextFunction
  ): Promise<void> {
    try {
      if (!req.user) throw new AppError(401, 'Unauthorized', 'UNAUTHORIZED');
      const categoryId = parseInt(req.params.id, 10);
      const data = await AdminService.updateCategoryWithRule(req.user.id, categoryId, req.body);
      res.status(200).json({
        message: 'Category updated successfully',
        data,
      });
    } catch (error) {
      next(error);
    }
  }

  /**
   * GET /api/admin/reward-rules
   */
  static async getRewardRules(
    _req: Request,
    res: Response,
    next: NextFunction
  ): Promise<void> {
    try {
      const data = await AdminService.listCategoriesWithRules();
      res.status(200).json({
        message: 'Reward rules retrieved successfully',
        data,
      });
    } catch (error) {
      next(error);
    }
  }

  /**
   * PUT /api/admin/reward-rules/:categoryId
   */
  static async updateRewardRule(
    req: Request,
    res: Response,
    next: NextFunction
  ): Promise<void> {
    try {
      if (!req.user) throw new AppError(401, 'Unauthorized', 'UNAUTHORIZED');
      const categoryId = parseInt(req.params.categoryId, 10);
      const data = await AdminService.updateRewardRule(req.user.id, categoryId, req.body);
      res.status(200).json({
        message: 'Reward rule updated successfully',
        data,
      });
    } catch (error) {
      next(error);
    }
  }

  /**
   * GET /api/admin/flagged-listings
   */
  static async getFlaggedListings(
    req: Request,
    res: Response,
    next: NextFunction
  ): Promise<void> {
    try {
      const status = req.query.status as string | undefined;
      const pagination = getPagination(req.query);
      const result = await AdminService.listFlaggedListings({
        status,
        page: pagination.page,
        limit: pagination.limit,
        offset: pagination.offset,
      });
      res.status(200).json({
        message: 'Flagged listings retrieved successfully',
        data: result.rows,
        meta: result.meta,
      });
    } catch (error) {
      next(error);
    }
  }

  /**
   * PATCH /api/admin/flagged-listings/:id
   */
  static async moderateFlag(
    req: Request,
    res: Response,
    next: NextFunction
  ): Promise<void> {
    try {
      if (!req.user) throw new AppError(401, 'Unauthorized', 'UNAUTHORIZED');
      const data = await AdminService.moderateFlag(
        req.user.id,
        req.params.id,
        req.body.action,
        req.body.review_note
      );
      res.status(200).json({
        message: `Flagged listing ${req.body.action === 'REMOVE_LISTING' ? 'removed' : 'dismissed'} successfully`,
        data,
      });
    } catch (error) {
      next(error);
    }
  }

  /**
   * GET /api/admin/settings
   */
  static async getSettings(
    _req: Request,
    res: Response,
    next: NextFunction
  ): Promise<void> {
    try {
      const data = await AdminService.getSystemSettings();
      res.status(200).json({
        message: 'System settings retrieved successfully',
        data,
      });
    } catch (error) {
      next(error);
    }
  }

  /**
   * PUT /api/admin/settings
   */
  static async updateSettings(
    req: Request,
    res: Response,
    next: NextFunction
  ): Promise<void> {
    try {
      if (!req.user) throw new AppError(401, 'Unauthorized', 'UNAUTHORIZED');
      const data = await AdminService.updateSystemSettings(req.user.id, req.body.settings);
      res.status(200).json({
        message: 'System settings updated successfully',
        data,
      });
    } catch (error) {
      next(error);
    }
  }
}
