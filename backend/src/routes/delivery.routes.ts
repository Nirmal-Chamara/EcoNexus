import { categories, checkIntake } from '../services/centerEligibility';
import { Router } from 'express';
import { z } from 'zod';
import { pool } from '../config/database';
import {
  authenticate,
  authorize,
  requireActive,
} from '../middleware/auth.middleware';
import { AppError } from '../utils/AppError';
import { emitPickupStatusUpdate } from '../sockets/pickup.socket';

const router = Router();
router.use(authenticate, requireActive);
router.get('/centers', authorize('COLLECTOR'), async (_, res, next) => {
  try {
    const r = await pool.query(
      `SELECT u.id,coalesce(rc.organization_name,v.organization_name,u.name) as name,d.address address_text,d.phone,d.rates,ST_Y(d.location) latitude,ST_X(d.location) longitude FROM users u JOIN partner_directory d ON d.user_id=u.id AND d.published LEFT JOIN recycling_center_profiles rc ON rc.user_id=u.id LEFT JOIN LATERAL (select organization_name from verification_requests where user_id=u.id and status='APPROVED' order by created_at desc limit 1) v ON true WHERE u.role='RECYCLING_CENTER' AND u.status='ACTIVE' ORDER BY name`
    );
    res.json({ data: r.rows });
  } catch (e) {
    next(e);
  }
});
router.get(
  '/incoming',
  authorize('RECYCLING_CENTER'),
  async (req, res, next) => {
    try {
      const r = await pool.query(
        `SELECT p.id,p.actual_weight,u.name,ARRAY(SELECT row_to_json(x) FROM (${categories}) x) AS materials FROM pickup_requests p JOIN pickup_allocations a ON a.pickup_request_id=p.id JOIN users u ON u.id=a.collector_id WHERE p.delivery_center_id=$1 AND p.status='IN_TRANSIT' AND a.status='IN_TRANSIT' AND p.verified_at IS NOT NULL ORDER BY p.updated_at`,
        [req.user!.id]
      );
      res.json({ data: r.rows });
    } catch (e) {
      next(e);
    }
  }
);
router.post('/:id/:action', async (req, res, next) => {
  const receive = req.params.action === 'receive';
  if (!receive)
    return next(
      new AppError(409, 'Agree with the center through Discussions first.')
    );
  if (req.user!.role !== 'RECYCLING_CENTER')
    return next(new AppError(403, 'Invalid delivery action.'));
  const id = req.params.id;
  const center = req.user!.id;
  if (
    !z.string().uuid().safeParse(id).success ||
    !z.string().uuid().safeParse(center).success
  )
    return next(new AppError(400, 'Choose a valid pickup and center.'));
  try {
    const c = await pool.connect();
    try {
      await c.query('BEGIN');
      const {
        rows: [p],
      } = await c.query(
        `SELECT p.id,p.actual_weight,p.delivery_center_id,a.collector_id,ARRAY(SELECT m.id FROM (${categories}) m) AS ids FROM pickup_requests p JOIN pickup_allocations a ON a.pickup_request_id=p.id WHERE p.id=$1 AND p.status='IN_TRANSIT' AND a.status='IN_TRANSIT' AND p.verified_at IS NOT NULL FOR UPDATE OF p,a`,
        [id]
      );
      if (!p || p.delivery_center_id !== center)
        throw new AppError(409, 'Pickup unavailable. Refresh and try again.');
      const centerName = await checkIntake(c, center, p);
      const weights = p.ids.map((n: number) => Number(req.body?.weights?.[n]));
      if (
        weights.some(
          (w: number) =>
            !Number.isFinite(w) ||
            w <= 0 ||
            Math.abs(w * 100 - Math.round(w * 100)) > 0.00001
        ) ||
        weights.reduce((s: number, w: number) => s + Math.round(w * 100), 0) !==
          Math.round(+p.actual_weight * 100)
      )
        throw new AppError(
          400,
          'Material weights must add up to the verified pickup weight.'
        );
      for (const [i, category] of p.ids.entries())
        await c.query(
          'INSERT INTO intake_records(center_user_id,category_id,quantity_kg,delivery_ref,pickup_id) VALUES($1,$2,$3,$4::uuid::text,$4::uuid)',
          [center, category, weights[i], id]
        );
      await c.query(
        'UPDATE recycling_center_profiles SET current_intake_kg=coalesce(current_intake_kg,0)+$2,updated_at=now() WHERE user_id=$1',
        [center, p.actual_weight]
      );
      await c.query(
        "UPDATE pickup_requests SET status='COMPLETED',updated_at=now() WHERE id=$1",
        [id]
      );
      await c.query(
        "UPDATE pickup_allocations SET status='COMPLETED',completed_at=now() WHERE pickup_request_id=$1 AND status='IN_TRANSIT'",
        [id]
      );
      await c.query(
        "UPDATE waste_listings SET status='collected',updated_at=now() WHERE id IN (SELECT listing_id FROM pickup_request_items WHERE request_id=$1)",
        [id]
      );
      await c.query(
        'UPDATE collector_profiles SET completed_pickups=completed_pickups+1 WHERE user_id=$1',
        [p.collector_id]
      );
      const status = 'COMPLETED';
      await c.query(
        'INSERT INTO pickup_request_events(request_id,status,note) VALUES($1,$2,$3)',
        [id, status, 'Received by ' + centerName]
      );
      await c.query('COMMIT');
      res.json({ data: { status } });
      try {
        emitPickupStatusUpdate(id, { status });
      } catch {}
    } catch (e) {
      await c.query('ROLLBACK');
      throw e;
    } finally {
      c.release();
    }
  } catch (e) {
    next(e);
  }
});
export default router;
