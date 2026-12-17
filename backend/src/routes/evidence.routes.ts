import { Router, RequestHandler } from 'express';
import { z } from 'zod';
import {
  authenticate,
  requireActive,
  authorize,
} from '../middleware/auth.middleware';
import { pool } from '../config/database';
import { AppError } from '../utils/AppError';

const router = Router();
const id = z.string().uuid();
router.use(authenticate, (_req, res, next) => {
  res.set('Cache-Control', 'private, no-store');
  next();
});
const applicant: RequestHandler = (req, _res, next) => {
  const user = req.user!;
  if (!user.emailVerified || user.status !== 'PENDING_VERIFICATION')
    return next(
      new AppError(
        403,
        'A pending application and verified email are required.'
      )
    );
  next();
};
router.use('/me', authorize('COLLECTOR', 'RECYCLING_CENTER'), applicant);
router.use('/admin', requireActive, authorize('ADMIN'));

const read: RequestHandler = async (req, res, next) => {
  try {
    const admin = req.user!.role === 'ADMIN';
    if (admin && !id.safeParse(req.params.id).success)
      throw new AppError(400, 'Invalid application.');
    const result = await pool.query(
      `SELECT v.id,v.organization_name,v.registration_no,v.status,v.evidence_version,
 u.member_no,COALESCE((SELECT json_agg(json_build_object('id',f.id,'mime',f.mime) ORDER BY f.uploaded_at,f.id)
 FROM verification_files f WHERE f.verification_id=v.id),'[]') AS files
 FROM verification_requests v JOIN users u ON u.id=v.user_id
 WHERE ${admin ? 'v.id=$1' : 'v.user_id=$1 AND v.requested_role=u.role'}
 ORDER BY v.created_at DESC,v.id DESC LIMIT 1`,
      [admin ? req.params.id : req.user!.id]
    );
    if (!result.rowCount) throw new AppError(404, 'Application not found.');
    res.json({ data: result.rows[0] });
  } catch (e) {
    next(e);
  }
};

router.get('/me', read);
router.get('/admin/:id', read);
router.get('/admin/:id/files/:file', async (req, res, next) => {
  try {
    if (
      !id.safeParse(req.params.id).success ||
      !id.safeParse(req.params.file).success
    )
      throw new AppError(400, 'Invalid document.');
    const r = await pool.query(
      'SELECT mime,content FROM verification_files WHERE verification_id=$1 AND id=$2',
      [req.params.id, req.params.file]
    );
    if (!r.rowCount)
      throw new AppError(404, 'Document unavailable. Refresh the application.');
    res.json({
      data: {
        mime: r.rows[0].mime,
        base64: r.rows[0].content.toString('base64'),
      },
    });
  } catch (e) {
    next(e);
  }
});
export default router;
