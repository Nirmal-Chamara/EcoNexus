import express from 'express';
import request from 'supertest';
import adminRoutes from '../routes/admin.routes';
import recyclingRoutes from '../routes/recycling.routes';
import { errorHandler } from '../middleware/errorHandler';
import { pool } from '../config/database';
import { signAccessToken } from '../utils/tokens';

jest.mock('../config/database', () => ({
  pool: { connect: jest.fn(), query: jest.fn() },
}));

const adminId = '00000000-0000-4000-8000-000000000001';
const userId = '00000000-0000-4000-8000-000000000002';
const flagId = '00000000-0000-4000-8000-000000000003';
const listingId = '00000000-0000-4000-8000-000000000004';

const adminUser = {
  id: adminId,
  role: 'ADMIN',
  status: 'ACTIVE',
  token_version: 0,
  email_verified_at: '2026-11-20',
};

const regularUser = {
  id: userId,
  role: 'USER',
  status: 'ACTIVE',
  token_version: 0,
  email_verified_at: '2026-11-20',
};

const app = express();
app.use(express.json());
app.use('/admin', adminRoutes);
app.use('/recycling', recyclingRoutes);
app.use(errorHandler);

const adminToken = () => signAccessToken({ id: adminId, role: 'ADMIN', token_version: 0 });
const userToken = () => signAccessToken({ id: userId, role: 'USER', token_version: 0 });

describe('Phase 2 Admin & Public Recycling Directory API', () => {
  let clientQuery: jest.Mock;

  beforeEach(() => {
    jest.clearAllMocks();
    jest.mocked(pool.query).mockImplementation((async (sql: string, params?: unknown[]) => {
      if (sql.includes('FROM users WHERE id =')) {
        return { rows: [params?.[0] === adminId ? adminUser : regularUser] };
      }
      if (sql.includes('FROM waste_categories wc')) {
        return { rows: [{ id: 1, name: 'Plastic', points_per_kg: 15, estimated_value_per_kg: 120 }] };
      }
      if (sql.includes('FROM system_settings')) {
        return { rows: [{ key: 'capacity_warning_pct', value: 80 }] };
      }
      if (sql.includes('FROM recycling_center_profiles rcp')) {
        return {
          rows: [
            {
              user_id: 'rc-1',
              organization_name: 'GreenCycle Hub',
              latitude: 6.9271,
              longitude: 79.8612,
              accepted_categories: [{ id: 1, name: 'Plastic', icon: '🧴' }],
            },
          ],
        };
      }
      return { rows: [] };
    }) as never);

    clientQuery = jest.fn(async (sql: string) => {
      if (sql.startsWith('SELECT * FROM waste_categories WHERE id =')) {
        return { rows: [{ id: 1, name: 'Plastic' }] };
      }
      if (sql.startsWith('INSERT INTO waste_categories')) {
        return { rows: [{ id: 8, name: 'Rubber', is_active: true }] };
      }
      if (sql.startsWith('INSERT INTO category_reward_rules')) {
        return { rows: [{ category_id: 8, points_per_kg: 20 }] };
      }
      if (sql.startsWith('SELECT * FROM listing_flags WHERE id =')) {
        return { rows: [{ id: flagId, listing_id: listingId, status: 'PENDING' }] };
      }
      if (sql.startsWith('UPDATE listing_flags')) {
        return { rows: [{ id: flagId, listing_id: listingId, status: 'REMOVED' }] };
      }
      if (sql.startsWith('INSERT INTO system_settings')) {
        return { rows: [{ key: 'capacity_warning_pct', value: 85 }] };
      }
      return { rows: [] };
    });

    jest.mocked(pool.connect).mockResolvedValue({
      query: clientQuery,
      release: jest.fn(),
    } as never);
  });

  it('rejects non-ADMIN users from admin Phase 2 endpoints with 403', async () => {
    const res = await request(app)
      .get('/admin/categories')
      .set('Authorization', `Bearer ${userToken()}`);
    expect(res.status).toBe(403);
    expect(res.body.code).toBe('FORBIDDEN');
  });

  it('allows ADMIN to list categories with reward rules', async () => {
    const res = await request(app)
      .get('/admin/categories')
      .set('Authorization', `Bearer ${adminToken()}`);
    expect(res.status).toBe(200);
    expect(res.body.data).toHaveLength(1);
    expect(res.body.data[0].points_per_kg).toBe(15);
  });

  it('rejects negative points_per_kg at validation boundary', async () => {
    const res = await request(app)
      .put('/admin/reward-rules/1')
      .set('Authorization', `Bearer ${adminToken()}`)
      .send({ points_per_kg: -5 });
    expect(res.status).toBe(400);
    expect(pool.connect).not.toHaveBeenCalled();
  });

  it('creates a new category and reward rule cleanly', async () => {
    const res = await request(app)
      .post('/admin/categories')
      .set('Authorization', `Bearer ${adminToken()}`)
      .send({ name: 'Rubber', points_per_kg: 20, estimated_value_per_kg: 110 });
    expect(res.status).toBe(201);
    expect(res.body.data.name).toBe('Rubber');
  });

  it('requires review_note when removing a flagged listing', async () => {
    const res = await request(app)
      .patch(`/admin/flagged-listings/${flagId}`)
      .set('Authorization', `Bearer ${adminToken()}`)
      .send({ action: 'REMOVE_LISTING' });
    expect(res.status).toBe(400);
  });

  it('moderates a pending flagged listing and archives the waste listing', async () => {
    const res = await request(app)
      .patch(`/admin/flagged-listings/${flagId}`)
      .set('Authorization', `Bearer ${adminToken()}`)
      .send({ action: 'REMOVE_LISTING', review_note: 'Prohibited hazardous waste' });
    expect(res.status).toBe(200);
    expect(res.body.data.status).toBe('REMOVED');
    expect(
      clientQuery.mock.calls.some(([sql]) =>
        String(sql).includes("UPDATE waste_listings SET status = 'removed'")
      )
    ).toBe(true);
  });

  it('updates system settings transactionally', async () => {
    const res = await request(app)
      .put('/admin/settings')
      .set('Authorization', `Bearer ${adminToken()}`)
      .send({ settings: [{ key: 'capacity_warning_pct', value: 85 }] });
    expect(res.status).toBe(200);
    expect(res.body.data[0].value).toBe(85);
  });

  it('allows regular active USER to fetch public recycling centers directory while blocking private dashboard', async () => {
    const publicRes = await request(app)
      .get('/recycling/public/centers')
      .set('Authorization', `Bearer ${userToken()}`);
    expect(publicRes.status).toBe(200);
    expect(publicRes.body.data[0].organization_name).toBe('GreenCycle Hub');

    const privateRes = await request(app)
      .get('/recycling/dashboard')
      .set('Authorization', `Bearer ${userToken()}`);
    expect(privateRes.status).toBe(403);
  });
});
