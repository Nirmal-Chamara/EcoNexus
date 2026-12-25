import { Router, Request, Response, NextFunction } from "express";
import { z } from "zod";
import { pool } from "../config/database";
import {
  authenticate,
  authorize,
  requireActive,
} from "../middleware/auth.middleware";
import { AppError } from "../utils/AppError";

const router = Router();
router.use(authenticate, requireActive, authorize("USER"));

function route(fn: (req: Request, uid: string) => Promise<unknown>) {
  return async (req: Request, res: Response, next: NextFunction) => {
    try {
      const data = await fn(req, req.user!.id);
      res.json({ success: true, data });
    } catch (e) {
      if (e instanceof z.ZodError)
        return next(new AppError(400, e.issues[0].message, "INVALID_INPUT"));
      next(e);
    }
  };
}

const balance = `(SELECT COALESCE(sum(points_awarded),0) FROM pickup_requests
 WHERE user_id=$1 AND verified_at IS NOT NULL)
 - (SELECT COALESCE(sum(cost),0) FROM partner_vouchers WHERE redeemed_by=$1)`;

router.get(
  "/home",
  route(async (_, uid) => {
    const { rows } = await pool.query(
      `
 SELECT
   (${balance})::int AS points,
   (SELECT count(*)::int FROM pickup_requests WHERE user_id=$1 AND status='COMPLETED') AS pickups,
   (SELECT coalesce(sum(actual_weight),0)::float8 FROM pickup_requests WHERE user_id=$1 AND status='COMPLETED') AS kg,
   (SELECT joined_at FROM paper_sprint WHERE user_id=$1) AS joined,
   (SELECT count(*)::int FROM paper_sprint) AS participants,
   (SELECT coalesce(sum((m->>'weight')::numeric),0)::float8
    FROM pickup_requests p JOIN paper_sprint s ON s.user_id=p.user_id
    CROSS JOIN LATERAL jsonb_array_elements(p.weighed_materials) m
    WHERE p.user_id=$1 AND p.status='COMPLETED' AND p.verified_at>=s.joined_at
    AND concat_ws(' ',m->>'name',m->>'category') ~* 'paper|cardboard') AS paper,
   (SELECT count(*)::int FROM partner_vouchers WHERE redeemed_by IS NULL AND expires_at>now()) AS offers,
   (SELECT coalesce(json_agg(t ORDER BY t.updated_at DESC),'[]') FROM (
    SELECT p.id,p.address_text,p.waste_type,p.status,p.updated_at,p.scheduled_time,p.actual_weight,p.points_awarded,
      CASE WHEN p.status IN ('ACCEPTED','IN_TRANSIT') THEN driver.name END AS driver,
      CASE WHEN p.status IN ('ACCEPTED','IN_TRANSIT') THEN driver.phone END AS phone
    FROM pickup_requests p
    LEFT JOIN LATERAL (SELECT u.name,u.phone FROM pickup_allocations a JOIN users u ON u.id=a.collector_id
      WHERE a.pickup_request_id=p.id AND a.status IN ('ACCEPTED','IN_TRANSIT') AND u.status='ACTIVE'
      ORDER BY a.assigned_at DESC LIMIT 1) driver ON true
    WHERE p.user_id=$1 AND EXISTS(SELECT 1 FROM pickup_request_items i WHERE i.request_id=p.id)
   ) t) AS requests`,
      [uid],
    );
    return rows[0];
  }),
);

router.post(
  "/sprint",
  route(async (_, uid) => {
    await pool.query(
      "INSERT INTO paper_sprint(user_id) VALUES ($1) ON CONFLICT DO NOTHING",
      [uid],
    );
    return true;
  }),
);

router.get(
  "/vouchers",
  route(
    async (_, uid) =>
      (
        await pool.query(
          `
 SELECT id,title,cost,expires_at,CASE WHEN redeemed_by=$1 THEN code END AS code
 FROM partner_vouchers WHERE (redeemed_by IS NULL AND expires_at>now()) OR redeemed_by=$1
 ORDER BY redeemed_at DESC NULLS LAST, expires_at`,
          [uid],
        )
      ).rows,
  ),
);

const id = z.string().uuid();
router.post(
  "/vouchers/:id",
  route(async (req, uid) => {
    const voucher = id.parse(req.params.id);
    const client = await pool.connect();
    try {
      await client.query("BEGIN");
      await client.query("SELECT id FROM users WHERE id=$1 FOR UPDATE", [uid]);
      const result = await client.query(
        `UPDATE partner_vouchers SET redeemed_by=$1, redeemed_at=now()
    WHERE id=$2 AND redeemed_by IS NULL AND expires_at>now() AND cost <= (${balance}) RETURNING id`,
        [uid, voucher],
      );
      if (!result.rowCount)
        throw new AppError(409, "Voucher unavailable or insufficient points.");
      await client.query("COMMIT");
      return true;
    } catch (e) {
      await client.query("ROLLBACK");
      throw e;
    } finally {
      client.release();
    }
  }),
);

router.get(
  "/offers",
  route(
    async (_, uid) =>
      (
        await pool.query(
          `
 SELECT o.id,o.kind,o.title,o.area,o.description,o.closed,o.owner_id=$1 AS mine,
 COALESCE((SELECT json_agg(json_build_object('visitor',CASE WHEN o.owner_id=$1 THEN m.visitor_id END,
 'mine',m.sender_id=$1,'body',m.body,'time',m.created_at) ORDER BY m.created_at)
 FROM offer_messages m WHERE m.offer_id=o.id AND (o.owner_id=$1 OR m.visitor_id=$1)),'[]') AS messages
 FROM community_offers o JOIN users u ON u.id=o.owner_id AND u.status='ACTIVE'
 WHERE NOT o.closed OR o.owner_id=$1 OR EXISTS(SELECT 1 FROM offer_messages WHERE offer_id=o.id AND visitor_id=$1)
 ORDER BY o.closed,o.created_at DESC`,
          [uid],
        )
      ).rows,
  ),
);

const text = (max: number) => z.string().trim().min(1).max(max);
router.post(
  "/offers",
  route(async (req, uid) => {
    const d = z
      .object({
        title: text(90),
        description: text(500),
        area: text(80),
        kind: z.enum(["reuse", "donate"]),
      })
      .parse(req.body);
    return (
      await pool.query(
        "INSERT INTO community_offers(owner_id,title,description,area,kind) VALUES ($1,$2,$3,$4,$5) RETURNING id",
        [uid, d.title, d.description, d.area, d.kind],
      )
    ).rows[0];
  }),
);
router.post(
  "/offers/:id/close",
  route(async (req, uid) => {
    const r = await pool.query(
      "UPDATE community_offers SET closed=true WHERE id=$1 AND owner_id=$2",
      [id.parse(req.params.id), uid],
    );
    if (!r.rowCount) throw new AppError(404, "Offer unavailable.");
    return true;
  }),
);
router.post(
  "/offers/:id/messages",
  route(async (req, uid) => {
    const d = z
      .object({ body: text(500), visitor: id.nullish() })
      .parse(req.body);
    const result = await pool.query(
      `INSERT INTO offer_messages(offer_id,visitor_id,sender_id,body)
 SELECT o.id, CASE WHEN o.owner_id=$2 THEN $3::uuid ELSE $2 END,$2,$4 FROM community_offers o
 WHERE o.id=$1 AND NOT o.closed AND (o.owner_id<>$2 OR EXISTS
 (SELECT 1 FROM offer_messages WHERE offer_id=o.id AND visitor_id=$3)) RETURNING id`,
      [id.parse(req.params.id), uid, d.visitor, d.body],
    );
    if (!result.rowCount) throw new AppError(409, "Conversation unavailable.");
    return true;
  }),
);
export default router;
