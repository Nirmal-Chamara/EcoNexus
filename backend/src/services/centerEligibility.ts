import type { PoolClient } from 'pg';
import { AppError } from '../utils/AppError';
export const categories = `SELECT DISTINCT c.id,c.name FROM pickup_request_items i JOIN listing_materials l ON l.listing_id=i.listing_id JOIN waste_categories c ON c.id=l.category_id WHERE i.request_id=p.id
UNION SELECT c.id,c.name FROM waste_categories c WHERE upper(c.name)=upper(p.waste_type) AND NOT EXISTS(SELECT 1 FROM pickup_request_items WHERE request_id=p.id)`;
export async function checkIntake(
  c: PoolClient,
  center: string,
  p: { ids: number[]; actual_weight: number }
) {
  const {
    rows: [hub],
  } = await c.query(
    "SELECT name FROM users WHERE id=$1 AND role='RECYCLING_CENTER' AND status='ACTIVE' FOR SHARE",
    [center]
  );
  if (!hub || !p.ids.length)
    throw new AppError(
      409,
      'An active center and recognized waste category are required.'
    );
  await c.query(
    'INSERT INTO recycling_center_profiles(user_id) VALUES($1) ON CONFLICT DO NOTHING',
    [center]
  );
  const {
    rows: [profile],
  } = await c.query(
    'SELECT * FROM recycling_center_profiles WHERE user_id=$1 FOR UPDATE',
    [center]
  );
  const accepted = await c.query(
    'SELECT category_id FROM recycling_center_categories WHERE center_user_id=$1',
    [center]
  );
  if (
    accepted.rows.length &&
    p.ids.some((n: number) => !accepted.rows.some((r) => r.category_id === n))
  )
    throw new AppError(409, 'This center does not accept all the materials.');
  if (
    +profile.total_capacity_kg > 0 &&
    +profile.current_intake_kg + +p.actual_weight > +profile.total_capacity_kg
  )
    throw new AppError(409, 'Center capacity exceeded.');
  return profile.organization_name || hub.name;
}
