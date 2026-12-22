import { db } from '../config/db';

export interface UpdateCollectorProfileDto {
  vehicleType?: string;
  vehicleCapacity?: number;
  serviceAreaRadiusKm?: number;
  primaryZone?: string;
  subZones?: string[];
  acceptedWasteStreams?: string[];
  operatingDays?: string[];
  shiftStart?: string;
  shiftEnd?: string;
  isAvailable?: boolean;
}

export class CollectorModel {
  static async nearby(latitude: number, longitude: number) {
    const result = await db.query(
      `WITH origin AS (
         SELECT ST_SetSRID(ST_MakePoint($1, $2), 4326)::geography AS point
       )
       SELECT split_part(trim(u.name), ' ', 1) AS name, c.vehicle_type,
              c.vehicle_capacity::float8 AS capacity, c.completed_pickups,
              GREATEST(1, CEIL(ST_Distance(c.current_location::geography, origin.point) / 1000))::int AS within_km
       FROM collector_profiles c JOIN users u ON u.id = c.user_id
       CROSS JOIN origin
       WHERE u.role = 'COLLECTOR' AND u.status = 'ACTIVE' AND c.is_available
         AND ST_DWithin(c.current_location::geography, origin.point, 50000)
       ORDER BY within_km, c.completed_pickups DESC, c.user_id
       LIMIT 50`,
      [longitude, latitude]
    );
    return result.rows;
  }

  static async updateLocation(userId: string, lat: number, lng: number) {
    // PostGIS ST_MakePoint uses (Longitude, Latitude)
    const query = `
      INSERT INTO collector_profiles (user_id, current_location, updated_at)
      VALUES ($1, ST_SetSRID(ST_MakePoint($2, $3), 4326), now())
      ON CONFLICT (user_id) DO UPDATE 
      SET current_location = EXCLUDED.current_location,
          updated_at = now()
      RETURNING 
        user_id, vehicle_type, vehicle_capacity, is_available, rating, completed_pickups, updated_at,
        ST_Y(current_location::geometry) AS latitude,
        ST_X(current_location::geometry) AS longitude;
    `;
    const result = await db.query(query, [userId, lng, lat]);
    return result.rows[0];
  }

  static async updateAvailability(userId: string, isAvailable: boolean) {
    const query = `
      INSERT INTO collector_profiles (user_id, is_available, updated_at)
      VALUES ($1, $2, now())
      ON CONFLICT (user_id) DO UPDATE
      SET is_available = $2, updated_at = now()
      RETURNING *;
    `;
    const result = await db.query(query, [userId, isAvailable]);
    return result.rows[0];
  }

  static async updateProfile(userId: string, data: UpdateCollectorProfileDto) {
    const query = `
      INSERT INTO collector_profiles (
        user_id, vehicle_type, vehicle_capacity, is_available,
        service_area_radius_km, primary_zone, sub_zones,
        accepted_waste_streams, operating_days, shift_start, shift_end,
        updated_at
      )
      VALUES (
        $1, $2, $3, COALESCE($4, false),
        COALESCE($5, 8.50), COALESCE($6, 'Ratnapura Central & East'),
        COALESCE($7::jsonb, '["Kuruwita North", "Kahawatta Road Corridor"]'::jsonb),
        COALESCE($8::jsonb, '["plastic", "paper", "metal", "ewaste"]'::jsonb),
        COALESCE($9::jsonb, '["MON", "TUE", "WED", "THU", "FRI"]'::jsonb),
        COALESCE($10, '08:00 AM'), COALESCE($11, '05:30 PM'),
        now()
      )
      ON CONFLICT (user_id) DO UPDATE
      SET vehicle_type = COALESCE($2, collector_profiles.vehicle_type),
          vehicle_capacity = COALESCE($3, collector_profiles.vehicle_capacity),
          is_available = COALESCE($4, collector_profiles.is_available),
          service_area_radius_km = COALESCE($5, collector_profiles.service_area_radius_km),
          primary_zone = COALESCE($6, collector_profiles.primary_zone),
          sub_zones = COALESCE($7::jsonb, collector_profiles.sub_zones),
          accepted_waste_streams = COALESCE($8::jsonb, collector_profiles.accepted_waste_streams),
          operating_days = COALESCE($9::jsonb, collector_profiles.operating_days),
          shift_start = COALESCE($10, collector_profiles.shift_start),
          shift_end = COALESCE($11, collector_profiles.shift_end),
          updated_at = now()
      RETURNING 
        user_id, vehicle_type, vehicle_capacity, is_available, rating, completed_pickups,
        service_area_radius_km, primary_zone, sub_zones, accepted_waste_streams,
        operating_days, shift_start, shift_end, updated_at,
        ST_Y(current_location::geometry) AS latitude,
        ST_X(current_location::geometry) AS longitude;
    `;
    const result = await db.query(query, [
      userId,
      data.vehicleType || null,
      data.vehicleCapacity ?? null,
      data.isAvailable !== undefined ? data.isAvailable : null,
      data.serviceAreaRadiusKm ?? null,
      data.primaryZone || null,
      data.subZones !== undefined ? JSON.stringify(data.subZones) : null,
      data.acceptedWasteStreams !== undefined ? JSON.stringify(data.acceptedWasteStreams) : null,
      data.operatingDays !== undefined ? JSON.stringify(data.operatingDays) : null,
      data.shiftStart || null,
      data.shiftEnd || null,
    ]);
    return result.rows[0];
  }

  static async getProfile(userId: string) {
    const query = `
      SELECT 
        c.user_id, c.vehicle_type, c.vehicle_capacity, c.is_available,
        c.rating, c.completed_pickups, c.service_area_radius_km, c.primary_zone,
        c.sub_zones, c.accepted_waste_streams, c.operating_days,
        c.shift_start, c.shift_end, c.created_at, c.updated_at,
        ST_Y(c.current_location::geometry) AS latitude,
        ST_X(c.current_location::geometry) AS longitude,
        u.name, u.email, u.phone
      FROM collector_profiles c
      JOIN users u ON c.user_id = u.id
      WHERE c.user_id = $1;
    `;
    const result = await db.query(query, [userId]);
    return result.rows[0] || null;
  }

  static async getAssignedPickups(collectorId: string) {
    const query = `
      SELECT 
        p.id, p.user_id, p.address_text, p.waste_type, p.estimated_weight,
        p.actual_weight, p.payout_amount, p.points_awarded, p.weighed_materials,
        p.verified_at, p.delivery_center_id, p.status, p.notes, p.scheduled_time, p.created_at,
        ST_Y(p.pickup_location::geometry) AS latitude,
        ST_X(p.pickup_location::geometry) AS longitude,
        a.id AS allocation_id, a.assigned_at, a.completed_at,
        u.name AS user_name, coalesce(p.contact_phone,u.phone) AS user_phone, u.email AS user_email
      FROM pickup_allocations a
      JOIN pickup_requests p ON a.pickup_request_id = p.id
      JOIN users u ON p.user_id = u.id
      WHERE a.collector_id = $1
      ORDER BY a.assigned_at DESC;
    `;
    const result = await db.query(query, [collectorId]);
    return result.rows;
  }

  static async getStats(collectorId: string) {
    const query = `
      SELECT 
        COUNT(CASE WHEN p.status = 'COMPLETED' THEN 1 END)::int AS completed_count,
        COALESCE(SUM(CASE WHEN p.status IN ('IN_TRANSIT', 'COMPLETED') THEN COALESCE(p.actual_weight, p.estimated_weight, 0) ELSE 0 END), 0)::numeric(10,2) AS total_weight_kg,
        COALESCE(SUM(CASE WHEN p.status IN ('IN_TRANSIT', 'COMPLETED') THEN COALESCE(p.payout_amount, 0) ELSE 0 END), 0)::numeric(10,2) AS total_payout,
        COALESCE(SUM(CASE WHEN p.status IN ('IN_TRANSIT', 'COMPLETED') THEN COALESCE(p.points_awarded, 0) ELSE 0 END), 0)::int AS total_points,
        COUNT(CASE WHEN p.status = 'ACCEPTED' OR p.status = 'IN_TRANSIT' THEN 1 END)::int AS active_count
      FROM pickup_allocations a
      JOIN pickup_requests p ON a.pickup_request_id = p.id
      WHERE a.collector_id = $1;
    `;
    const result = await db.query(query, [collectorId]);
    return (
      result.rows[0] || {
        completed_count: 0,
        total_weight_kg: 0,
        total_payout: 0,
        total_points: 0,
        active_count: 0,
      }
    );
  }
}
