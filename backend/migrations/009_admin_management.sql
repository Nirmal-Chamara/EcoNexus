-- 009_admin_management.sql: Admin Reward/Value Rules, Listing Moderation, System Settings, and Recycling Center Coordinates

-- 1. Category Reward & Value Rules (FR27)
CREATE TABLE IF NOT EXISTS category_reward_rules (
  category_id            INT PRIMARY KEY REFERENCES waste_categories(id) ON DELETE CASCADE,
  points_per_kg          DECIMAL(10,2) NOT NULL DEFAULT 10.00 CHECK (points_per_kg >= 0),
  estimated_value_per_kg DECIMAL(10,2) NOT NULL DEFAULT 0.00 CHECK (estimated_value_per_kg >= 0),
  co2_saved_per_kg       DECIMAL(10,4) NOT NULL DEFAULT 0.0000 CHECK (co2_saved_per_kg >= 0),
  landfill_saved_per_kg  DECIMAL(10,4) NOT NULL DEFAULT 0.0000 CHECK (landfill_saved_per_kg >= 0),
  completion_multiplier  DECIMAL(4,2)  NOT NULL DEFAULT 1.00 CHECK (completion_multiplier >= 0),
  is_active              BOOLEAN NOT NULL DEFAULT TRUE,
  updated_by             UUID REFERENCES users(id) ON DELETE SET NULL,
  updated_at             TIMESTAMPTZ NOT NULL DEFAULT now()
);

-- Seed baseline reward & environmental coefficients for default waste categories
INSERT INTO category_reward_rules (
  category_id,
  points_per_kg,
  estimated_value_per_kg,
  co2_saved_per_kg,
  landfill_saved_per_kg,
  completion_multiplier
)
SELECT
  wc.id,
  CASE wc.name
    WHEN 'Plastic'   THEN 15.00
    WHEN 'Paper'     THEN 10.00
    WHEN 'Cardboard' THEN 12.00
    WHEN 'Metal'     THEN 25.00
    WHEN 'Glass'     THEN 8.00
    WHEN 'E-Waste'   THEN 50.00
    WHEN 'Textiles'  THEN 14.00
    ELSE 10.00
  END,
  CASE wc.name
    WHEN 'Plastic'   THEN 120.00
    WHEN 'Paper'     THEN 65.00
    WHEN 'Cardboard' THEN 75.00
    WHEN 'Metal'     THEN 280.00
    WHEN 'Glass'     THEN 45.00
    WHEN 'E-Waste'   THEN 450.00
    WHEN 'Textiles'  THEN 90.00
    ELSE 50.00
  END,
  CASE wc.name
    WHEN 'Plastic'   THEN 1.5000
    WHEN 'Paper'     THEN 0.9000
    WHEN 'Cardboard' THEN 1.1000
    WHEN 'Metal'     THEN 4.0000
    WHEN 'Glass'     THEN 0.3000
    WHEN 'E-Waste'   THEN 5.2000
    WHEN 'Textiles'  THEN 2.1000
    ELSE 1.0000
  END,
  CASE wc.name
    WHEN 'Plastic'   THEN 0.0035
    WHEN 'Paper'     THEN 0.0020
    WHEN 'Cardboard' THEN 0.0025
    WHEN 'Metal'     THEN 0.0015
    WHEN 'Glass'     THEN 0.0010
    WHEN 'E-Waste'   THEN 0.0022
    WHEN 'Textiles'  THEN 0.0028
    ELSE 0.0020
  END,
  1.00
FROM waste_categories wc
ON CONFLICT (category_id) DO NOTHING;

-- 2. Flagged Waste / Reuse Listings Moderation Queue (FR28)
DO $$ BEGIN
  CREATE TYPE flag_status AS ENUM ('PENDING', 'DISMISSED', 'REMOVED');
EXCEPTION
  WHEN duplicate_object THEN null;
END $$;

CREATE TABLE IF NOT EXISTS listing_flags (
  id          UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  listing_id  UUID NOT NULL REFERENCES waste_listings(id) ON DELETE CASCADE,
  reported_by UUID NOT NULL REFERENCES users(id) ON DELETE CASCADE,
  reason      VARCHAR(100) NOT NULL,
  details     TEXT,
  status      flag_status NOT NULL DEFAULT 'PENDING',
  reviewed_by UUID REFERENCES users(id) ON DELETE SET NULL,
  review_note TEXT,
  created_at  TIMESTAMPTZ NOT NULL DEFAULT now(),
  reviewed_at TIMESTAMPTZ
);

CREATE INDEX IF NOT EXISTS idx_listing_flags_status ON listing_flags(status, created_at DESC);
CREATE INDEX IF NOT EXISTS idx_listing_flags_listing ON listing_flags(listing_id);

-- 3. Platform System Settings (Proposal Section 3.3.1)
CREATE TABLE IF NOT EXISTS system_settings (
  key         VARCHAR(100) PRIMARY KEY,
  value       JSONB NOT NULL,
  description TEXT,
  updated_by  UUID REFERENCES users(id) ON DELETE SET NULL,
  updated_at  TIMESTAMPTZ NOT NULL DEFAULT now()
);

INSERT INTO system_settings (key, value, description) VALUES
  (
    'operational_notice',
    '{"title":"OPERATIONAL NOTICE","message":"Normal operations across all collection sectors.","severity":"info","active":false}'::jsonb,
    'Platform-wide operational banner shown on the Admin Dashboard'
  ),
  (
    'capacity_warning_pct',
    '80'::jsonb,
    'Percentage threshold at which recycling centers are flagged as nearing capacity'
  ),
  (
    'max_matching_radius_km',
    '25'::jsonb,
    'Maximum geographic search radius in kilometers for smart collector matching'
  ),
  (
    'pickup_expiry_hours',
    '48'::jsonb,
    'Hours before an unaccepted pickup request expires'
  ),
  (
    'maintenance_mode',
    'false'::jsonb,
    'When true, non-admin operations are temporarily paused for maintenance'
  )
ON CONFLICT (key) DO NOTHING;

-- 4. Geolocation Coordinates on Recycling Center Profiles (FR19 support)
ALTER TABLE recycling_center_profiles
  ADD COLUMN IF NOT EXISTS latitude DECIMAL(9,6),
  ADD COLUMN IF NOT EXISTS longitude DECIMAL(9,6);

CREATE INDEX IF NOT EXISTS idx_rc_profiles_coords
  ON recycling_center_profiles (latitude, longitude)
  WHERE latitude IS NOT NULL AND longitude IS NOT NULL;
