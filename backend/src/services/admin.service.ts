import { pool } from '../config/database';
import { AppError } from '../utils/AppError';

export type ReportPeriod = 'week' | 'month' | 'quarter';

export interface CategoryWithRuleInput {
  name?: string;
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

const CATEGORY_COLORS = ['#10B981', '#F59E0B', '#3B82F6', '#8B5CF6', '#EC4899', '#14B8A6', '#6366F1'];

function periodIntervalSql(period: ReportPeriod): string {
  switch (period) {
    case 'week':
      return "INTERVAL '7 days'";
    case 'quarter':
      return "INTERVAL '90 days'";
    case 'month':
    default:
      return "INTERVAL '30 days'";
  }
}

export class AdminService {
  // ── Categories & Reward Rules (FR27) ───────────────────────────────────────

  static async listCategoriesWithRules() {
    const { rows } = await pool.query(
      `SELECT
         wc.id,
         wc.name,
         wc.description,
         wc.icon,
         wc.sort_order,
         wc.is_active,
         wc.created_at,
         COALESCE(r.points_per_kg, 10.00)::float8          AS points_per_kg,
         COALESCE(r.estimated_value_per_kg, 0.00)::float8  AS estimated_value_per_kg,
         COALESCE(r.co2_saved_per_kg, 0.0000)::float8      AS co2_saved_per_kg,
         COALESCE(r.landfill_saved_per_kg, 0.0000)::float8 AS landfill_saved_per_kg,
         COALESCE(r.completion_multiplier, 1.00)::float8   AS completion_multiplier,
         COALESCE(r.is_active, wc.is_active)               AS rule_active,
         r.updated_at                                      AS rule_updated_at
       FROM waste_categories wc
       LEFT JOIN category_reward_rules r ON r.category_id = wc.id
       ORDER BY wc.sort_order ASC, wc.id ASC`
    );
    return rows;
  }

  static async createCategoryWithRule(
    actorId: string,
    input: Required<Pick<CategoryWithRuleInput, 'name'>> & CategoryWithRuleInput
  ) {
    const client = await pool.connect();
    try {
      await client.query('BEGIN');

      const catRes = await client.query(
        `INSERT INTO waste_categories (name, description, icon, sort_order, is_active)
         VALUES ($1, $2, $3, COALESCE($4, (SELECT COALESCE(MAX(sort_order), 0) + 1 FROM waste_categories)), COALESCE($5, TRUE))
         RETURNING *`,
        [input.name, input.description ?? null, input.icon ?? '♻️', input.sort_order ?? null, input.is_active ?? true]
      );
      const category = catRes.rows[0];

      const ruleRes = await client.query(
        `INSERT INTO category_reward_rules (
           category_id, points_per_kg, estimated_value_per_kg,
           co2_saved_per_kg, landfill_saved_per_kg, completion_multiplier, is_active, updated_by
         )
         VALUES ($1, $2, $3, $4, $5, $6, $7, $8)
         RETURNING *`,
        [
          category.id,
          input.points_per_kg ?? 10,
          input.estimated_value_per_kg ?? 50,
          input.co2_saved_per_kg ?? 1,
          input.landfill_saved_per_kg ?? 0.002,
          input.completion_multiplier ?? 1,
          input.is_active ?? true,
          actorId,
        ]
      );

      await client.query(
        `INSERT INTO audit_logs (actor_id, action, target_id, meta)
         VALUES ($1, 'ADMIN_CREATE_CATEGORY', $2, $3)`,
        [actorId, String(category.id), JSON.stringify({ name: category.name })]
      );

      await client.query('COMMIT');
      return { ...category, ...ruleRes.rows[0] };
    } catch (error: unknown) {
      await client.query('ROLLBACK');
      const pgErr = error as { code?: string };
      if (pgErr?.code === '23505') {
        throw new AppError(409, 'Category name already exists', 'CATEGORY_EXISTS');
      }
      throw error;
    } finally {
      client.release();
    }
  }

  static async updateCategoryWithRule(
    actorId: string,
    categoryId: number,
    input: CategoryWithRuleInput
  ) {
    const client = await pool.connect();
    try {
      await client.query('BEGIN');

      const existing = await client.query('SELECT * FROM waste_categories WHERE id = $1 FOR UPDATE', [categoryId]);
      if (existing.rows.length === 0) {
        throw new AppError(404, 'Waste category not found', 'NOT_FOUND');
      }

      const catRes = await client.query(
        `UPDATE waste_categories SET
           name        = COALESCE($2, name),
           description = COALESCE($3, description),
           icon        = COALESCE($4, icon),
           sort_order  = COALESCE($5, sort_order),
           is_active   = COALESCE($6, is_active)
         WHERE id = $1
         RETURNING *`,
        [
          categoryId,
          input.name ?? null,
          input.description ?? null,
          input.icon ?? null,
          input.sort_order ?? null,
          input.is_active ?? null,
        ]
      );

      const ruleRes = await client.query(
        `INSERT INTO category_reward_rules (
           category_id, points_per_kg, estimated_value_per_kg,
           co2_saved_per_kg, landfill_saved_per_kg, completion_multiplier, is_active, updated_by, updated_at
         )
         VALUES ($1, COALESCE($2, 10), COALESCE($3, 50), COALESCE($4, 1), COALESCE($5, 0.002), COALESCE($6, 1), COALESCE($7, TRUE), $8, now())
         ON CONFLICT (category_id) DO UPDATE SET
           points_per_kg          = COALESCE($2, category_reward_rules.points_per_kg),
           estimated_value_per_kg = COALESCE($3, category_reward_rules.estimated_value_per_kg),
           co2_saved_per_kg       = COALESCE($4, category_reward_rules.co2_saved_per_kg),
           landfill_saved_per_kg  = COALESCE($5, category_reward_rules.landfill_saved_per_kg),
           completion_multiplier  = COALESCE($6, category_reward_rules.completion_multiplier),
           is_active              = COALESCE($7, category_reward_rules.is_active),
           updated_by             = $8,
           updated_at             = now()
         RETURNING *`,
        [
          categoryId,
          input.points_per_kg ?? null,
          input.estimated_value_per_kg ?? null,
          input.co2_saved_per_kg ?? null,
          input.landfill_saved_per_kg ?? null,
          input.completion_multiplier ?? null,
          input.is_active ?? null,
          actorId,
        ]
      );

      await client.query(
        `INSERT INTO audit_logs (actor_id, action, target_id, meta)
         VALUES ($1, 'ADMIN_UPDATE_CATEGORY', $2, $3)`,
        [actorId, String(categoryId), JSON.stringify(input)]
      );

      await client.query('COMMIT');
      return { ...catRes.rows[0], ...ruleRes.rows[0] };
    } catch (error: unknown) {
      await client.query('ROLLBACK');
      const pgErr = error as { code?: string };
      if (pgErr?.code === '23505') {
        throw new AppError(409, 'Category name already exists', 'CATEGORY_EXISTS');
      }
      throw error;
    } finally {
      client.release();
    }
  }

  static async updateRewardRule(
    actorId: string,
    categoryId: number,
    input: Omit<CategoryWithRuleInput, 'name' | 'description' | 'icon' | 'sort_order'>
  ) {
    return AdminService.updateCategoryWithRule(actorId, categoryId, input);
  }

  // ── Flagged Listings Moderation (FR28) ─────────────────────────────────────

  static async listFlaggedListings(params: {
    status?: string;
    page: number;
    limit: number;
    offset: number;
  }) {
    const filters: string[] = [];
    const values: unknown[] = [];
    let idx = 1;

    if (params.status) {
      filters.push(`lf.status = $${idx++}`);
      values.push(params.status);
    }

    const whereClause = filters.length > 0 ? `WHERE ${filters.join(' AND ')}` : '';

    const dataQuery = `
      SELECT
        lf.id,
        lf.listing_id,
        lf.reason,
        lf.details,
        lf.status,
        lf.review_note,
        lf.created_at,
        lf.reviewed_at,
        wl.title         AS listing_title,
        wl.description   AS listing_description,
        wl.quantity      AS listing_quantity,
        wl.unit          AS listing_unit,
        wl.pathway       AS listing_pathway,
        wl.status        AS listing_status,
        wc.name          AS category_name,
        owner.id         AS owner_id,
        owner.name       AS owner_name,
        owner.email      AS owner_email,
        reporter.id      AS reporter_id,
        reporter.name    AS reporter_name
      FROM listing_flags lf
      JOIN waste_listings wl ON wl.id = lf.listing_id
      JOIN waste_categories wc ON wc.id = wl.category_id
      JOIN users owner ON owner.id = wl.user_id
      JOIN users reporter ON reporter.id = lf.reported_by
      ${whereClause}
      ORDER BY lf.created_at DESC
      LIMIT $${idx} OFFSET $${idx + 1}
    `;

    const countQuery = `SELECT COUNT(*)::int AS total FROM listing_flags lf ${whereClause}`;

    const [rowsRes, countRes] = await Promise.all([
      pool.query(dataQuery, [...values, params.limit, params.offset]),
      pool.query(countQuery, values),
    ]);

    const total = countRes.rows[0]?.total ?? 0;
    return {
      rows: rowsRes.rows,
      meta: {
        total,
        page: params.page,
        limit: params.limit,
        totalPages: Math.ceil(total / params.limit),
      },
    };
  }

  static async moderateFlag(
    actorId: string,
    flagId: string,
    action: 'DISMISS' | 'REMOVE_LISTING',
    reviewNote?: string
  ) {
    const client = await pool.connect();
    try {
      await client.query('BEGIN');

      const flagRes = await client.query(
        'SELECT * FROM listing_flags WHERE id = $1 FOR UPDATE',
        [flagId]
      );
      if (flagRes.rows.length === 0) {
        throw new AppError(404, 'Flagged listing record not found', 'NOT_FOUND');
      }

      const flag = flagRes.rows[0];
      if (flag.status !== 'PENDING') {
        throw new AppError(409, 'This flag has already been processed', 'ALREADY_PROCESSED');
      }

      const nextStatus = action === 'REMOVE_LISTING' ? 'REMOVED' : 'DISMISSED';

      const updatedFlagRes = await client.query(
        `UPDATE listing_flags
         SET status = $2, reviewed_by = $3, review_note = $4, reviewed_at = now()
         WHERE id = $1
         RETURNING *`,
        [flagId, nextStatus, actorId, reviewNote ?? null]
      );

      if (action === 'REMOVE_LISTING') {
        await client.query(
          `UPDATE waste_listings SET status = 'removed', updated_at = now() WHERE id = $1`,
          [flag.listing_id]
        );
      }

      await client.query(
        `INSERT INTO audit_logs (actor_id, action, target_id, meta)
         VALUES ($1, $2, $3, $4)`,
        [
          actorId,
          action === 'REMOVE_LISTING' ? 'ADMIN_REMOVE_FLAGGED_LISTING' : 'ADMIN_DISMISS_FLAG',
          flag.listing_id,
          JSON.stringify({ flagId, reviewNote: reviewNote ?? null }),
        ]
      );

      await client.query('COMMIT');
      return updatedFlagRes.rows[0];
    } catch (error) {
      await client.query('ROLLBACK');
      throw error;
    } finally {
      client.release();
    }
  }

  // ── System Settings (Sec 3.3.1) ────────────────────────────────────────────

  static async getSystemSettings() {
    const { rows } = await pool.query(
      `SELECT key, value, description, updated_by, updated_at
       FROM system_settings
       ORDER BY key ASC`
    );
    return rows;
  }

  static async updateSystemSettings(
    actorId: string,
    updates: Array<{ key: string; value: unknown }>
  ) {
    const client = await pool.connect();
    try {
      await client.query('BEGIN');
      const updatedRows = [];

      for (const item of updates) {
        const res = await client.query(
          `INSERT INTO system_settings (key, value, updated_by, updated_at)
           VALUES ($1, $2::jsonb, $3, now())
           ON CONFLICT (key) DO UPDATE SET
             value      = EXCLUDED.value,
             updated_by = EXCLUDED.updated_by,
             updated_at = now()
           RETURNING *`,
          [item.key, JSON.stringify(item.value), actorId]
        );
        updatedRows.push(res.rows[0]);
      }

      await client.query(
        `INSERT INTO audit_logs (actor_id, action, target_id, meta)
         VALUES ($1, 'ADMIN_UPDATE_SETTINGS', NULL, $2)`,
        [actorId, JSON.stringify({ keys: updates.map((u) => u.key) })]
      );

      await client.query('COMMIT');
      return updatedRows;
    } catch (error) {
      await client.query('ROLLBACK');
      throw error;
    } finally {
      client.release();
    }
  }

  // ── Live Dashboard Telemetry & Reports ─────────────────────────────────────

  static async getDashboardMetrics() {
    const [
      userStatsRes,
      pendingVerifCountRes,
      priorityVerifRes,
      settingsRes,
      divertedRes,
      centersRes,
      categoryFlowRes,
    ] = await Promise.all([
      pool.query(`SELECT role, status, COUNT(*)::int AS count FROM users GROUP BY role, status`),
      pool.query(`SELECT COUNT(*)::int AS count FROM verification_requests WHERE status = 'PENDING'`),
      pool.query(`
        SELECT
          v.id, v.requested_role, v.organization_name, v.registration_no,
          v.document_url, v.evidence_version, v.status, v.created_at,
          u.id AS user_id, u.name AS user_name, u.email AS user_email, u.phone AS user_phone,
          cp.vehicle_type, cp.vehicle_capacity
        FROM verification_requests v
        JOIN users u ON v.user_id = u.id
        LEFT JOIN collector_profiles cp ON cp.user_id = u.id
        WHERE v.status = 'PENDING'
        ORDER BY v.created_at DESC
        LIMIT 5
      `),
      pool.query(`SELECT key, value FROM system_settings WHERE key IN ('operational_notice', 'capacity_warning_pct')`),
      pool.query(`
        SELECT
          (SELECT COALESCE(SUM(estimated_weight), 0)::float8 FROM pickup_requests WHERE status = 'COMPLETED') AS pickup_kg,
          (SELECT COALESCE(SUM(quantity_kg), 0)::float8 FROM intake_records) AS intake_kg,
          (SELECT COALESCE(SUM(ir.quantity_kg * COALESCE(r.points_per_kg, 10)), 0)::float8
           FROM intake_records ir
           LEFT JOIN category_reward_rules r ON r.category_id = ir.category_id) AS total_points,
          (SELECT COALESCE(SUM(ir.quantity_kg * COALESCE(r.estimated_value_per_kg, 0)), 0)::float8
           FROM intake_records ir
           LEFT JOIN category_reward_rules r ON r.category_id = ir.category_id) AS total_value_lkr
      `),
      pool.query(`
        SELECT
          COUNT(*)::int AS total_profiles,
          COUNT(*) FILTER (WHERE total_capacity_kg > 0)::int AS configured_profiles,
          COUNT(*) FILTER (WHERE total_capacity_kg > 0 AND (current_intake_kg / total_capacity_kg) * 100 >= 80)::int AS nearing_capacity
        FROM recycling_center_profiles
      `),
      pool.query(`
        SELECT
          wc.name AS category,
          COALESCE(SUM(ir.quantity_kg), 0)::float8 AS weight_kg
        FROM waste_categories wc
        LEFT JOIN intake_records ir ON ir.category_id = wc.id
        WHERE wc.is_active = TRUE
        GROUP BY wc.id, wc.name, wc.sort_order
        ORDER BY weight_kg DESC, wc.sort_order ASC
        LIMIT 5
      `),
    ]);

    let totalCollectors = 0;
    let activeCollectors = 0;
    let totalCenters = 0;
    for (const row of userStatsRes.rows) {
      if (row.role === 'COLLECTOR') {
        totalCollectors += row.count;
        if (row.status === 'ACTIVE') activeCollectors += row.count;
      } else if (row.role === 'RECYCLING_CENTER') {
        totalCenters += row.count;
      }
    }

    const settingsMap = new Map<string, unknown>(
      settingsRes.rows.map((r: { key: string; value: unknown }) => [r.key, r.value])
    );
    const noticeSetting = (settingsMap.get('operational_notice') as {
      title?: string;
      message?: string;
      severity?: 'info' | 'warning' | 'alert';
      active?: boolean;
    }) ?? {
      title: 'OPERATIONAL NOTICE',
      message: 'All collection sectors operating normally.',
      severity: 'info',
      active: false,
    };

    const divertedRow = divertedRes.rows[0] || {
      pickup_kg: 0,
      intake_kg: 0,
      total_points: 0,
      total_value_lkr: 0,
    };
    const totalKg = Math.max(Number(divertedRow.intake_kg || 0), Number(divertedRow.pickup_kg || 0));
    const totalDivertedTons = Number((totalKg / 1000).toFixed(2));
    const totalPoints = Math.round(Number(divertedRow.total_points || 0));
    const totalValueLkr = Math.round(Number(divertedRow.total_value_lkr || 0));

    const totalCategoryKg = categoryFlowRes.rows.reduce(
      (sum: number, r: { weight_kg: number }) => sum + Number(r.weight_kg || 0),
      0
    );

    const materialVolumeFlow = categoryFlowRes.rows.map(
      (row: { category: string; weight_kg: number }, idx: number) => {
        const kg = Number(row.weight_kg || 0);
        return {
          category: row.category,
          percentage: totalCategoryKg > 0 ? Math.round((kg / totalCategoryKg) * 100) : 0,
          weightTons: Number((kg / 1000).toFixed(3)),
          color: CATEGORY_COLORS[idx % CATEGORY_COLORS.length],
        };
      }
    );

    const priorityVerifications = priorityVerifRes.rows.map((row: Record<string, unknown>) => ({
      id: row.id,
      user_id: row.user_id,
      name: row.user_name || 'Anonymous User',
      email: row.user_email,
      phone: row.user_phone,
      requestedRole: row.requested_role,
      organizationName:
        row.organization_name ||
        (row.requested_role === 'COLLECTOR' ? 'Independent Hauler' : 'Recycling Center'),
      vehicleInfo: row.vehicle_type
        ? `${row.vehicle_type}${row.vehicle_capacity ? ` • ${row.vehicle_capacity}kg Capacity` : ''}`
        : row.registration_no
          ? `Reg: ${row.registration_no}`
          : undefined,
      status: row.status,
      createdAt: row.created_at,
      documentUrl: row.document_url,
      registrationNo: row.registration_no,
      evidenceVersion: row.evidence_version,
      organization: row.organization_name,
      documents: row.evidence_version || row.document_url ? ['Supporting document attached'] : [],
    }));

    const centersStats = centersRes.rows[0] || { total_profiles: 0, nearing_capacity: 0 };

    return {
      notice: {
        title: noticeSetting.title || 'OPERATIONAL NOTICE',
        message: noticeSetting.message || 'All sectors operating normally.',
        severity: noticeSetting.severity || 'info',
        active: Boolean(noticeSetting.active),
      },
      metrics: {
        totalDivertedTons,
        divertedGrowthMoM: `${totalKg.toFixed(1)} kg total`,
        haulerCount: totalCollectors,
        onDutyHaulers: activeCollectors,
        centerCount: Math.max(totalCenters, Number(centersStats.total_profiles || 0)),
        centersNearingCapacity: Number(centersStats.nearing_capacity || 0),
        ecoPointsIssued: totalPoints >= 1000 ? `${(totalPoints / 1000).toFixed(1)}k` : String(totalPoints),
        ecoPointsRedeemedValue: `LKR ${totalValueLkr.toLocaleString()}`,
      },
      pendingVerificationsCount: pendingVerifCountRes.rows[0]?.count || 0,
      priorityVerifications,
      materialVolumeFlow,
      sectorClusters: [],
      systemVitality: {
        activeFleetTotal: totalCollectors,
        complianceRate: totalCollectors > 0 ? Math.round((activeCollectors / totalCollectors) * 100) : 100,
        avgSlaHours: 0,
      },
    };
  }

  static async getReports(period: ReportPeriod = 'month') {
    const interval = periodIntervalSql(period);

    const [summaryRes, categoryBreakdownRes, centerUtilizationRes, auditSummaryRes] = await Promise.all([
      pool.query(`
        SELECT
          (SELECT COALESCE(SUM(quantity_kg), 0)::float8 FROM intake_records WHERE received_at >= NOW() - ${interval}) AS intake_kg,
          (SELECT COUNT(*)::int FROM intake_records WHERE received_at >= NOW() - ${interval}) AS intake_count,
          (SELECT COUNT(*)::int FROM intake_records WHERE status = 'PROCESSED' AND updated_at >= NOW() - ${interval}) AS processed_count,
          (SELECT COUNT(*)::int FROM pickup_requests WHERE status = 'COMPLETED' AND updated_at >= NOW() - ${interval}) AS completed_pickups,
          (SELECT COUNT(*)::int FROM users WHERE created_at >= NOW() - ${interval}) AS new_users,
          (SELECT COUNT(*)::int FROM listing_flags WHERE status = 'PENDING') AS pending_flags
      `),
      pool.query(`
        SELECT
          wc.id,
          wc.name,
          wc.icon,
          COALESCE(SUM(ir.quantity_kg), 0)::float8 AS total_kg,
          COALESCE(SUM(ir.quantity_kg * COALESCE(r.co2_saved_per_kg, 0)), 0)::float8 AS co2_saved_kg,
          COALESCE(SUM(ir.quantity_kg * COALESCE(r.estimated_value_per_kg, 0)), 0)::float8 AS estimated_value_lkr,
          COALESCE(SUM(ir.quantity_kg * COALESCE(r.points_per_kg, 0)), 0)::float8 AS reward_points
        FROM waste_categories wc
        LEFT JOIN intake_records ir
          ON ir.category_id = wc.id AND ir.received_at >= NOW() - ${interval}
        LEFT JOIN category_reward_rules r ON r.category_id = wc.id
        GROUP BY wc.id, wc.name, wc.icon, wc.sort_order
        ORDER BY total_kg DESC, wc.sort_order ASC
      `),
      pool.query(`
        SELECT
          rcp.user_id,
          COALESCE(rcp.organization_name, u.name) AS center_name,
          rcp.total_capacity_kg::float8,
          rcp.current_intake_kg::float8,
          CASE WHEN rcp.total_capacity_kg > 0
            THEN ROUND((rcp.current_intake_kg / rcp.total_capacity_kg) * 100, 1)::float8
            ELSE 0
          END AS utilization_pct
        FROM recycling_center_profiles rcp
        JOIN users u ON u.id = rcp.user_id
        ORDER BY utilization_pct DESC, rcp.current_intake_kg DESC
        LIMIT 10
      `),
      pool.query(`
        SELECT action, COUNT(*)::int AS count
        FROM audit_logs
        WHERE created_at >= NOW() - ${interval}
        GROUP BY action
        ORDER BY count DESC
        LIMIT 10
      `),
    ]);

    const summary = summaryRes.rows[0] || {};
    const totalCo2SavedKg = categoryBreakdownRes.rows.reduce(
      (acc: number, row: { co2_saved_kg: number }) => acc + Number(row.co2_saved_kg || 0),
      0
    );

    return {
      period,
      generatedAt: new Date().toISOString(),
      summary: {
        totalIntakeKg: Number(summary.intake_kg || 0),
        totalIntakeTons: Number((Number(summary.intake_kg || 0) / 1000).toFixed(3)),
        intakeCount: Number(summary.intake_count || 0),
        processedCount: Number(summary.processed_count || 0),
        completedPickups: Number(summary.completed_pickups || 0),
        newUsers: Number(summary.new_users || 0),
        pendingFlags: Number(summary.pending_flags || 0),
        totalCo2SavedKg: Number(totalCo2SavedKg.toFixed(2)),
      },
      categoryBreakdown: categoryBreakdownRes.rows,
      centerUtilization: centerUtilizationRes.rows,
      auditActivity: auditSummaryRes.rows,
    };
  }
}
