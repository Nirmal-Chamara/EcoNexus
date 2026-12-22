import { categories, checkIntake } from '../services/centerEligibility';
import { Router, Request, Response, NextFunction } from 'express';
import { z } from 'zod';
import { pool } from '../config/database';
import {
  authenticate,
  authorize,
  requireActive,
} from '../middleware/auth.middleware';
import { AppError } from '../utils/AppError';
import { PickupRequestModel } from '../models/pickupRequest.model';
const router = Router();
router.use(authenticate, requireActive);
const partners = authorize('COLLECTOR', 'RECYCLING_CENTER');
const uuid = z.string().uuid();
const phone = z
  .string()
  .trim()
  .regex(/^\+?[0-9]{9,15}$/);
const wrap =
  (fn: (req: Request) => Promise<unknown>) =>
  async (req: Request, res: Response, next: NextFunction) => {
    try {
      res.set('Cache-Control', 'private, no-store');
      res.json({ data: await fn(req) });
    } catch (e) {
      next(
        e instanceof z.ZodError
          ? new AppError(400, 'Check the phone number, address and map point.')
          : e
      );
    }
  };
const fields = `u.id,u.role,coalesce(v.organization_name,u.name) AS name,d.phone,d.address,d.rates,d.offers_pickup,d.published,ST_Y(d.location) latitude,ST_X(d.location) longitude,
 coalesce((select json_agg(w.name order by w.name) from recycling_center_categories a join waste_categories w on w.id=a.category_id where a.center_user_id=u.id),'[]') as categories`;
const directory = `FROM users u LEFT JOIN partner_directory d ON d.user_id=u.id LEFT JOIN LATERAL (SELECT organization_name FROM verification_requests WHERE user_id=u.id AND status='APPROVED' ORDER BY created_at DESC LIMIT 1) v ON true`;
router.get(
  '/',
  wrap(
    async () =>
      (
        await pool.query(
          `SELECT ${fields} ${directory} WHERE u.status='ACTIVE' AND u.role IN ('COLLECTOR','RECYCLING_CENTER') AND d.published ORDER BY name`
        )
      ).rows
  )
);
router.get(
  '/me',
  partners,
  wrap(
    async (req) =>
      (
        await pool.query(
          `SELECT ${fields},u.phone AS account_phone ${directory} WHERE u.id=$1`,
          [req.user!.id]
        )
      ).rows[0]
  )
);
router.put(
  '/me',
  partners,
  wrap(async (req) => {
    const d = z
      .object({
        address: z.string().trim().min(5).max(300),
        phone,
        latitude: z.number().min(-90).max(90),
        longitude: z.number().min(-180).max(180),
        rates: z.string().trim().max(500),
        offers_pickup: z.boolean(),
        published: z.boolean(),
      })
      .parse(req.body);
    await pool.query(
      `INSERT INTO partner_directory(user_id,address,phone,location,rates,offers_pickup,published) VALUES($1,$2,$3,ST_SetSRID(ST_MakePoint($4,$5),4326),$6,$7,$8)
 ON CONFLICT(user_id) DO UPDATE SET address=excluded.address,phone=excluded.phone,location=excluded.location,rates=excluded.rates,offers_pickup=excluded.offers_pickup,published=excluded.published`,
      [
        req.user!.id,
        d.address,
        d.phone,
        d.longitude,
        d.latitude,
        d.rates,
        req.user!.role === 'COLLECTOR' || d.offers_pickup,
        d.published,
      ]
    );
    return true;
  })
);
router.get(
  '/agreements',
  wrap(async (req) => {
    const id = req.query.request ? uuid.parse(req.query.request) : null;
    return (
      await pool.query(
        `SELECT a.id,a.stage,a.state,a.request_id,p.status,p.transport,p.scheduled_time,p.waste_type,p.estimated_weight,p.actual_weight,p.images,p.notes,p.verified_at,
 CASE WHEN a.requester=$1 THEN a.requester_ok ELSE a.partner_ok END AS confirmed,
 CASE WHEN a.requester=$1 THEN a.partner_ok ELSE a.requester_ok END AS other_confirmed,
 u.name,CASE WHEN u.role='USER' THEN coalesce(p.contact_phone,u.phone) ELSE coalesce(d.phone,u.phone) END AS phone,
 CASE WHEN u.role='USER' AND p.transport='pickup' THEN p.address_text ELSE d.address END AS address,
 ST_Y(CASE WHEN u.role='USER' AND p.transport='pickup' THEN p.pickup_location ELSE d.location END) AS latitude,
 ST_X(CASE WHEN u.role='USER' AND p.transport='pickup' THEN p.pickup_location ELSE d.location END) AS longitude,
 (SELECT json_agg(json_build_object('title',l.title,'quantity',l.quantity,'unit',l.unit,'description',l.description,'clean',l.is_cleaned,'sorted',l.is_sorted)) FROM pickup_request_items i JOIN waste_listings l ON l.id=i.listing_id WHERE i.request_id=p.id) items
 FROM pickup_agreements a JOIN pickup_requests p ON p.id=a.request_id JOIN users u ON u.id=CASE WHEN a.requester=$1 THEN a.partner ELSE a.requester END LEFT JOIN partner_directory d ON d.user_id=u.id
 WHERE $1 IN (a.requester,a.partner) AND ($2::uuid IS NULL OR p.id=$2) AND a.state!='closed' AND p.status IN ('PENDING','ACCEPTED','IN_TRANSIT') ORDER BY a.created_at DESC`,
        [req.user!.id, id]
      )
    ).rows;
  })
);
router.post(
  '/discuss/:id',
  authorize('COLLECTOR'),
  wrap(async (req) => {
    const id = uuid.parse(req.params.id),
      uid = req.user!.id,
      hub = req.body?.centerId ? uuid.parse(req.body.centerId) : null;
    const c = await pool.connect();
    try {
      await c.query('BEGIN');
      const {
        rows: [p],
      } = await c.query(
        'SELECT * FROM pickup_requests WHERE id=$1 FOR UPDATE',
        [id]
      );
      if (!p) throw new AppError(404, 'Pickup unavailable.');
      if (hub) {
        const ok = await c.query(
          `SELECT 1 FROM pickup_allocations a JOIN users u ON u.id=$3 JOIN partner_directory d ON d.user_id=u.id WHERE a.pickup_request_id=$1 AND a.collector_id=$2 AND a.status='IN_TRANSIT' AND u.role='RECYCLING_CENTER' AND u.status='ACTIVE' AND d.published`,
          [id, uid, hub]
        );
        if (
          !ok.rowCount ||
          !p.verified_at ||
          p.delivery_center_id ||
          p.status !== 'IN_TRANSIT'
        )
          throw new AppError(409, 'Delivery unavailable.');
      } else if (p.status !== 'PENDING' || p.target_partner)
        throw new AppError(409, 'Pickup unavailable.');
      const contact = await c.query(
        'SELECT coalesce(d.phone,u.phone) phone FROM users u LEFT JOIN partner_directory d ON d.user_id=u.id WHERE u.id=$1',
        [uid]
      );
      if (!contact.rows[0].phone)
        throw new AppError(400, 'Add a phone number in your profile first.');
      await c.query(
        'INSERT INTO pickup_agreements(request_id,stage,requester,partner) VALUES($1,$2,$3,$4) ON CONFLICT DO NOTHING',
        [id, hub ? 'delivery' : 'collection', hub ? uid : p.user_id, hub || uid]
      );
      await c.query('COMMIT');
      return true;
    } catch (e) {
      await c.query('ROLLBACK');
      throw e;
    } finally {
      c.release();
    }
  })
);
router.post(
  '/agreements/:id',
  wrap(async (req) => {
    const id = uuid.parse(req.params.id),
      uid = req.user!.id;
    const action = z.enum(['confirm', 'decline']).parse(req.body.action);
    const c = await pool.connect();
    try {
      await c.query('BEGIN');
      const {
        rows: [p],
      } = await c.query(
        `SELECT p.* FROM pickup_requests p JOIN pickup_agreements a ON a.request_id=p.id WHERE a.id=$1 AND $2 IN(a.partner,a.requester) FOR UPDATE OF p`,
        [id, uid]
      );
      const {
        rows: [a],
      } = await c.query(
        "SELECT * FROM pickup_agreements WHERE id=$1 AND state='waiting' FOR UPDATE",
        [id]
      );
      if (
        !p ||
        !a ||
        (a.stage === 'collection'
          ? p.status !== 'PENDING'
          : p.status !== 'IN_TRANSIT' || !!p.delivery_center_id)
      )
        throw new AppError(409, 'This discussion is no longer open.');
      if (action === 'decline') {
        await c.query(
          "UPDATE pickup_agreements SET state='closed' WHERE id=$1",
          [id]
        );
        if (p.target_partner && a.stage === 'collection') {
          await c.query(
            "UPDATE pickup_requests SET status='CANCELLED',updated_at=now() WHERE id=$1",
            [p.id]
          );
          await c.query(
            "UPDATE waste_listings SET status='active' WHERE id IN(SELECT listing_id FROM pickup_request_items WHERE request_id=$1)",
            [p.id]
          );
          await c.query(
            "INSERT INTO pickup_request_events(request_id,status,note) VALUES($1,'cancelled','Direct request declined. Listings are available again.')",
            [p.id]
          );
        }
      } else {
        const {
          rows: [other],
        } = await c.query(
          "SELECT role FROM users WHERE id=$1 AND status='ACTIVE' FOR SHARE",
          [uid === a.partner ? a.requester : a.partner]
        );
        if (!other)
          throw new AppError(409, 'The other account is unavailable.');
        const {
          rows: [deal],
        } = await c.query(
          'UPDATE pickup_agreements SET requester_ok=requester_ok OR requester=$2,partner_ok=partner_ok OR partner=$2 WHERE id=$1 RETURNING *',
          [id, uid]
        );
        if (deal.requester_ok && deal.partner_ok) {
          const center =
            (uid === a.partner ? req.user!.role : other.role) ===
            'RECYCLING_CENTER';
          if (center) {
            const {
              rows: [items],
            } = await c.query(
              `SELECT ARRAY(SELECT m.id FROM (${categories}) m) AS ids FROM pickup_requests p WHERE p.id=$1`,
              [p.id]
            );
            await checkIntake(c, a.partner, {
              ids: items.ids,
              actual_weight: p.actual_weight ?? p.estimated_weight,
            });
          }

          await c.query(
            "UPDATE pickup_agreements SET state=CASE WHEN id=$1 THEN 'accepted' ELSE 'closed' END WHERE request_id=$2 AND stage=$3 AND state='waiting'",
            [id, p.id, a.stage]
          );
          if (a.stage === 'collection') {
            await c.query(
              "UPDATE pickup_requests SET status='ACCEPTED',delivery_center_id=$2,updated_at=now() WHERE id=$1",
              [p.id, center ? a.partner : null]
            );
            await c.query(
              "INSERT INTO pickup_allocations(pickup_request_id,collector_id,status) VALUES($1,$2,'ACCEPTED')",
              [p.id, a.partner]
            );
          } else {
            await c.query(
              'UPDATE pickup_requests SET delivery_center_id=$2,updated_at=now() WHERE id=$1',
              [p.id, a.partner]
            );
          }
          await c.query(
            'INSERT INTO pickup_request_events(request_id,status,note) VALUES($1,$2,$3)',
            [
              p.id,
              a.stage === 'collection' ? 'accepted' : 'in_transit',
              'Both parties confirmed the phone agreement.',
            ]
          );
        }
      }
      await c.query('COMMIT');
      return true;
    } catch (e) {
      await c.query('ROLLBACK');
      throw e;
    } finally {
      c.release();
    }
  })
);
router.post(
  '/handover/:id',
  authorize('RECYCLING_CENTER'),
  wrap(async (req) => {
    const id = uuid.parse(req.params.id);
    const input = z
      .object({
        handshakePin: z.string().regex(/^\d{4}$/),
        actualWeight: z.number().min(0.01).max(5000),
      })
      .parse(req.body);
    const r = await pool.query(
      "SELECT 1 FROM pickup_requests WHERE id=$1 AND target_partner=$2 AND delivery_center_id=$2 AND status='ACCEPTED'",
      [id, req.user!.id]
    );
    if (!r.rowCount) throw new AppError(409, 'No agreed handover here.');
    await PickupRequestModel.verifyAndWeigh(id, req.user!.id, input);
    return true;
  })
);
export default router;
