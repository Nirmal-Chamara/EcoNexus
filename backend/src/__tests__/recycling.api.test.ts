import express from 'express';
import request from 'supertest';
import recyclingRoutes from '../routes/recycling.routes';
import { errorHandler } from '../middleware/errorHandler';
import { pool } from '../config/database';
import { signAccessToken } from '../utils/tokens';

jest.mock('../config/database', () => ({
  pool: { connect: jest.fn(), query: jest.fn() },
}));

const centerUserId = '00000000-0000-4000-8000-000000000011';
const regularUserId = '00000000-0000-4000-8000-000000000012';
const intakeId = '00000000-0000-4000-8000-000000000013';

const centerUser = {
  id: centerUserId,
  role: 'RECYCLING_CENTER',
  status: 'ACTIVE',
  token_version: 0,
  email_verified_at: '2026-11-20',
};

const regularUser = {
  id: regularUserId,
  role: 'USER',
  status: 'ACTIVE',
  token_version: 0,
  email_verified_at: '2026-11-20',
};

const app = express();
app.use(express.json());
app.use('/recycling', recyclingRoutes);
app.use(errorHandler);

const centerToken = () =>
  signAccessToken({ id: centerUserId, role: 'RECYCLING_CENTER', token_version: 0 });
const userToken = () =>
  signAccessToken({ id: regularUserId, role: 'USER', token_version: 0 });

describe('Phase 4 Recycling Center API & State Machine Tests', () => {
  let categoryAccepted = true;
  let currentIntakeStatus: 'RECEIVED' | 'SORTED' | 'PROCESSED' = 'RECEIVED';

  beforeEach(() => {
    jest.clearAllMocks();
    categoryAccepted = true;
    currentIntakeStatus = 'RECEIVED';

    jest.mocked(pool.query).mockImplementation((async (sql: string, params?: unknown[]) => {
      if (sql.includes('FROM users WHERE id =')) {
        return { rows: [params?.[0] === centerUserId ? centerUser : regularUser] };
      }
      if (sql.includes('INSERT INTO recycling_center_profiles (user_id)')) {
        return { rows: [], rowCount: 0 };
      }
      if (sql.includes('INSERT INTO recycling_center_profiles')) {
        return {
          rows: [
            {
              user_id: centerUserId,
              organization_name: 'EcoHub Colombo',
              latitude: 6.9271,
              longitude: 79.8612,
              total_capacity_kg: 5000,
            },
          ],
          rowCount: 1,
        };
      }
      if (sql.includes('FROM recycling_center_categories')) {
        return { rows: categoryAccepted ? [{ '?column?': 1 }] : [], rowCount: categoryAccepted ? 1 : 0 };
      }
      if (sql.includes('INSERT INTO intake_records')) {
        return {
          rows: [
            {
              id: intakeId,
              center_user_id: centerUserId,
              category_id: 1,
              quantity_kg: 120,
              status: 'RECEIVED',
            },
          ],
          rowCount: 1,
        };
      }
      if (sql.includes('UPDATE recycling_center_profiles')) {
        return { rows: [], rowCount: 1 };
      }
      if (sql.includes('SELECT status FROM intake_records')) {
        return { rows: [{ status: currentIntakeStatus }], rowCount: 1 };
      }
      if (sql.includes('UPDATE intake_records SET status =')) {
        return {
          rows: [{ id: intakeId, status: params?.[0] }],
          rowCount: 1,
        };
      }
      return { rows: [], rowCount: 0 };
    }) as never);
  });

  it('blocks non-recycling-center users from private recycling endpoints with 403', async () => {
    const res = await request(app)
      .get('/recycling/profile')
      .set('Authorization', `Bearer ${userToken()}`);
    expect(res.status).toBe(403);
    expect(res.body.code).toBe('FORBIDDEN');
  });

  it('updates recycling center profile with valid geolocation coordinates', async () => {
    const res = await request(app)
      .put('/recycling/profile')
      .set('Authorization', `Bearer ${centerToken()}`)
      .send({
        organization_name: 'EcoHub Colombo',
        latitude: 6.9271,
        longitude: 79.8612,
        total_capacity_kg: 5000,
      });
    expect(res.status).toBe(200);
    expect(res.body.data.latitude).toBe(6.9271);
    expect(res.body.data.longitude).toBe(79.8612);
  });

  it('rejects out-of-range latitude at Zod validation boundary', async () => {
    const res = await request(app)
      .put('/recycling/profile')
      .set('Authorization', `Bearer ${centerToken()}`)
      .send({ latitude: 120, longitude: 79.8612 });
    expect(res.status).toBe(400);
  });

  it('rejects intake for a category not accepted by the recycling center', async () => {
    categoryAccepted = false;
    const res = await request(app)
      .post('/recycling/intake')
      .set('Authorization', `Bearer ${centerToken()}`)
      .send({ category_id: 2, quantity_kg: 50 });
    expect(res.status).toBe(400);
    expect(res.body.code).toBe('CATEGORY_NOT_ACCEPTED');
  });

  it('logs valid intake and enforces RECEIVED -> SORTED -> PROCESSED state transitions', async () => {
    const createRes = await request(app)
      .post('/recycling/intake')
      .set('Authorization', `Bearer ${centerToken()}`)
      .send({ category_id: 1, quantity_kg: 120, delivery_ref: 'DEL-001' });
    expect(createRes.status).toBe(201);
    expect(createRes.body.data.status).toBe('RECEIVED');

    // Invalid jump: RECEIVED -> PROCESSED
    const invalidRes = await request(app)
      .put(`/recycling/intake/${intakeId}/status`)
      .set('Authorization', `Bearer ${centerToken()}`)
      .send({ status: 'PROCESSED' });
    expect(invalidRes.status).toBe(400);
    expect(invalidRes.body.code).toBe('INVALID_STATUS_TRANSITION');

    // Valid transition: RECEIVED -> SORTED
    const sortedRes = await request(app)
      .put(`/recycling/intake/${intakeId}/status`)
      .set('Authorization', `Bearer ${centerToken()}`)
      .send({ status: 'SORTED' });
    expect(sortedRes.status).toBe(200);
    expect(sortedRes.body.data.status).toBe('SORTED');

    // Invalid backward transition: SORTED -> RECEIVED
    currentIntakeStatus = 'SORTED';
    const backwardRes = await request(app)
      .put(`/recycling/intake/${intakeId}/status`)
      .set('Authorization', `Bearer ${centerToken()}`)
      .send({ status: 'RECEIVED' });
    expect(backwardRes.status).toBe(400);
    expect(backwardRes.body.code).toBe('INVALID_STATUS_TRANSITION');
  });
});
