/**
 * admin.service.ts
 *
 * API client helpers for all ADMIN-gated endpoints:
 *   GET  /api/admin/users
 *   GET  /api/admin/users/:id          (derived — re-uses getUsers with id filter hack,
 *                                       or we call a dedicated lookup via /users/me equivalent)
 *   PATCH /api/admin/users/:id/status
 *   GET  /api/admin/verifications
 *   PATCH /api/admin/verifications/:id/process
 */

import { apiClient } from './api';
import type { UserRole, AccountStatus, AdminUser, UserSummary } from '../types/user';
import type { PaginatedMeta } from '../types/api';
import type { VerificationRequest, VerificationStatus } from '../types/verification';
export type { AdminUser } from '../types/user';
export type { PaginatedMeta } from '../types/api';
export type { VerificationRequest, VerificationStatus } from '../types/verification';

// ─── User Types ────────────────────────────────────────────────────────────────

export interface GetUsersParams {
  search?: string;
  role?: UserRole | '';
  status?: AccountStatus | '';
  page?: number;
  limit?: number;
}

export interface GetUsersResponse {
  message: string;
  data: AdminUser[];
  meta: PaginatedMeta;
}

export interface AdminAuditLog {
  id: number;
  action: string;
  target_id: string | null;
  meta: Record<string, unknown> | null;
  created_at: string;
  actor_id: string | null;
  actor_name: string;
}

export interface AdminUserDetail extends AdminUser {
  updated_at: string;
  activity: AdminAuditLog[];
}

// ─── Verification Types ────────────────────────────────────────────────────────

export interface GetVerificationsParams {
  status?: VerificationStatus | '';
  page?: number;
  limit?: number;
}

export interface GetVerificationsResponse {
  message: string;
  data: VerificationRequest[];
  meta: PaginatedMeta;
}

export interface ProcessVerificationInput {
  evidence_version?: string;
  status: 'APPROVED' | 'REJECTED';
  review_note?: string;
}

// ─── Dashboard Metrics Types ──────────────────────────────────────────────────

export interface AdminDashboardNotice {
  title: string;
  message: string;
  severity: 'info' | 'warning' | 'alert';
  active: boolean;
}

export interface AdminDashboardMetricsData {
  totalDivertedTons: number;
  divertedGrowthMoM: string;
  haulerCount: number;
  onDutyHaulers: number;
  centerCount: number;
  centersNearingCapacity: number;
  ecoPointsIssued: string;
  ecoPointsRedeemedValue: string;
}

export interface PriorityVerificationItem {
  id: string;
  user_id: string;
  name: string;
  email: string;
  phone?: string;
  requestedRole: UserRole;
  organizationName: string;
  vehicleInfo?: string;
  status: VerificationStatus;
  createdAt: string;
  documentUrl?: string;
  documents?: string[];
  evidenceVersion?: string | null;
  registrationNo?: string | null;
  organization?: string | null;
}

export interface MaterialVolumeFlowItem {
  category: string;
  percentage: number;
  weightTons: number;
  color: string;
}

export interface SectorClusterItem {
  name: string;
  status: 'Normal' | 'Heavy' | 'Bottleneck';
  efficiency: number;
  pickupsRate: string;
  color: string;
}

export interface SystemVitalityMetrics {
  activeFleetTotal: number;
  complianceRate: number;
  avgSlaHours: number;
}

export interface AdminDashboardData {
  notice: AdminDashboardNotice;
  metrics: AdminDashboardMetricsData;
  pendingVerificationsCount: number;
  priorityVerifications: PriorityVerificationItem[];
  materialVolumeFlow: MaterialVolumeFlowItem[];
  sectorClusters: SectorClusterItem[];
  systemVitality: SystemVitalityMetrics;
}

export interface AdminDashboardResponse {
  message: string;
  data: AdminDashboardData;
}

// ─── Categories, Reward Rules, Moderation, Settings & Reports ──────────────────

export interface AdminCategoryWithRule {
  id: number;
  name: string;
  description: string | null;
  icon: string | null;
  sort_order: number;
  is_active: boolean;
  points_per_kg: number;
  estimated_value_per_kg: number;
  co2_saved_per_kg: number;
  landfill_saved_per_kg: number;
  completion_multiplier: number;
}

export interface CreateCategoryInput {
  name: string;
  description?: string;
  icon?: string;
  sort_order?: number;
  is_active?: boolean;
  points_per_kg?: number;
  estimated_value_per_kg?: number;
  co2_saved_per_kg?: number;
  landfill_saved_per_kg?: number;
  completion_multiplier?: number;
}

export type UpdateCategoryInput = Partial<CreateCategoryInput>;

export interface UpdateRewardRuleInput {
  points_per_kg?: number;
  estimated_value_per_kg?: number;
  co2_saved_per_kg?: number;
  landfill_saved_per_kg?: number;
  completion_multiplier?: number;
  is_active?: boolean;
}

export type FlagStatus = 'PENDING' | 'DISMISSED' | 'REMOVED';

export interface FlaggedListingItem {
  id: string;
  listing_id: string;
  reason: string;
  details: string | null;
  status: FlagStatus;
  review_note: string | null;
  created_at: string;
  reviewed_at: string | null;
  listing_title: string;
  listing_description: string | null;
  listing_quantity: number;
  listing_unit: string;
  listing_pathway: string;
  listing_status: string;
  category_name: string;
  owner_id: string;
  owner_name: string;
  owner_email: string;
  reporter_id: string;
  reporter_name: string;
}

export interface GetFlaggedListingsResponse {
  message: string;
  data: FlaggedListingItem[];
  meta: PaginatedMeta;
}

export interface SystemSettingItem {
  key: string;
  value: unknown;
  description: string | null;
  updated_at: string;
}

export type AdminReportPeriod = 'week' | 'month' | 'quarter';

export interface AdminReportData {
  period: AdminReportPeriod;
  generatedAt: string;
  summary: {
    totalIntakeKg: number;
    totalIntakeTons: number;
    intakeCount: number;
    processedCount: number;
    completedPickups: number;
    newUsers: number;
    pendingFlags: number;
    totalCo2SavedKg: number;
  };
  categoryBreakdown: {
    id: number;
    name: string;
    icon: string | null;
    total_kg: number;
    co2_saved_kg: number;
    estimated_value_lkr: number;
    reward_points: number;
  }[];
  centerUtilization: {
    user_id: string;
    center_name: string;
    total_capacity_kg: number;
    current_intake_kg: number;
    utilization_pct: number;
  }[];
  auditActivity: {
    action: string;
    count: number;
  }[];
}

// ─── Admin Service ──────────────────────────────────────────────────────────────

export const adminService = {
  /**
   * GET /api/admin/dashboard
   * Consolidated statistics, pending verifications, material volume flow, and sector clusters.
   */
  async getDashboardMetrics(): Promise<AdminDashboardResponse> {
    const response = await apiClient.get<AdminDashboardResponse>('/admin/dashboard');
    return response.data;
  },

  /**
   * GET /api/admin/users
   * Fetch paginated, filterable user list.
   */
  async getUsers(params: GetUsersParams = {}): Promise<GetUsersResponse> {
    const response = await apiClient.get<GetUsersResponse>('/admin/users', {
      params: {
        ...(params.search ? { search: params.search } : {}),
        ...(params.role ? { role: params.role } : {}),
        ...(params.status ? { status: params.status } : {}),
        page: params.page ?? 1,
        limit: params.limit ?? 20,
      },
    });
    return response.data;
  },

  /**
   * GET /api/admin/users/:id
   * Fetch a full profile and recent audit activity for one user.
   */
  async getUser(userId: string): Promise<{ message: string; data: AdminUserDetail }> {
    const response = await apiClient.get<{ message: string; data: AdminUserDetail }>(
      `/admin/users/${userId}`
    );
    return response.data;
  },

  /**
   * PATCH /api/admin/users/:id/status
   * Update a user's account_status and auto-invalidate their sessions.
   */
  async updateUserStatus(
    userId: string,
    status: Exclude<AccountStatus, 'REJECTED'>,
    reason: string
  ): Promise<{ message: string; data: UserSummary }> {
    const response = await apiClient.patch<{ message: string; data: UserSummary }>(
      `/admin/users/${userId}/status`,
      { status, ...(reason ? { reason } : {}) }
    );
    return response.data;
  },

  /**
   * GET /api/admin/verifications
   * Fetch paginated verification queue.
   */
  async getVerifications(params: GetVerificationsParams = {}): Promise<GetVerificationsResponse> {
    const response = await apiClient.get<GetVerificationsResponse>('/admin/verifications', {
      params: {
        ...(params.status ? { status: params.status } : {}),
        page: params.page ?? 1,
        limit: params.limit ?? 20,
      },
    });
    return response.data;
  },

  /**
   * PATCH /api/admin/verifications/:id/process
   * Approve or reject a pending verification request.
   */
  async processVerification(
    verificationId: string,
    input: ProcessVerificationInput
  ): Promise<{ message: string; member_no?: string }> {
    const response = await apiClient.patch<{ message: string; member_no?: string }>(
      `/admin/verifications/${verificationId}/process`,
      input
    );
    return response.data;
  },

  async getCategories(): Promise<{ message: string; data: AdminCategoryWithRule[] }> {
    const response = await apiClient.get<{ message: string; data: AdminCategoryWithRule[] }>(
      '/admin/categories'
    );
    return response.data;
  },

  async createCategory(
    input: CreateCategoryInput
  ): Promise<{ message: string; data: AdminCategoryWithRule }> {
    const response = await apiClient.post<{ message: string; data: AdminCategoryWithRule }>(
      '/admin/categories',
      input
    );
    return response.data;
  },

  async updateCategory(
    categoryId: number,
    input: UpdateCategoryInput
  ): Promise<{ message: string; data: AdminCategoryWithRule }> {
    const response = await apiClient.put<{ message: string; data: AdminCategoryWithRule }>(
      `/admin/categories/${categoryId}`,
      input
    );
    return response.data;
  },

  async getRewardRules(): Promise<{ message: string; data: AdminCategoryWithRule[] }> {
    const response = await apiClient.get<{ message: string; data: AdminCategoryWithRule[] }>(
      '/admin/reward-rules'
    );
    return response.data;
  },

  async updateRewardRule(
    categoryId: number,
    input: UpdateRewardRuleInput
  ): Promise<{ message: string; data: AdminCategoryWithRule }> {
    const response = await apiClient.put<{ message: string; data: AdminCategoryWithRule }>(
      `/admin/reward-rules/${categoryId}`,
      input
    );
    return response.data;
  },

  async getFlaggedListings(
    params: { status?: FlagStatus | ''; page?: number; limit?: number } = {}
  ): Promise<GetFlaggedListingsResponse> {
    const response = await apiClient.get<GetFlaggedListingsResponse>('/admin/flagged-listings', {
      params: {
        ...(params.status ? { status: params.status } : {}),
        page: params.page ?? 1,
        limit: params.limit ?? 20,
      },
    });
    return response.data;
  },

  async moderateFlaggedListing(
    flagId: string,
    action: 'DISMISS' | 'REMOVE_LISTING',
    reviewNote?: string
  ): Promise<{ message: string; data: FlaggedListingItem }> {
    const response = await apiClient.patch<{ message: string; data: FlaggedListingItem }>(
      `/admin/flagged-listings/${flagId}`,
      {
        action,
        ...(reviewNote ? { review_note: reviewNote } : {}),
      }
    );
    return response.data;
  },

  async getSettings(): Promise<{ message: string; data: SystemSettingItem[] }> {
    const response = await apiClient.get<{ message: string; data: SystemSettingItem[] }>(
      '/admin/settings'
    );
    return response.data;
  },

  async updateSettings(
    settings: { key: string; value: unknown }[]
  ): Promise<{ message: string; data: SystemSettingItem[] }> {
    const response = await apiClient.put<{ message: string; data: SystemSettingItem[] }>(
      '/admin/settings',
      { settings }
    );
    return response.data;
  },

  async getReports(
    period: AdminReportPeriod = 'month'
  ): Promise<{ message: string; data: AdminReportData }> {
    const response = await apiClient.get<{ message: string; data: AdminReportData }>(
      '/admin/reports',
      { params: { period } }
    );
    return response.data;
  },
};
