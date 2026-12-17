-- 010_collector_dispatch_config.sql: Persist Collector Dispatch Radius, Sub-Zones, Waste Streams & Shift Window

ALTER TABLE collector_profiles
  ADD COLUMN IF NOT EXISTS service_area_radius_km DECIMAL(6,2) NOT NULL DEFAULT 8.50,
  ADD COLUMN IF NOT EXISTS primary_zone VARCHAR(120) NOT NULL DEFAULT 'Ratnapura Central & East',
  ADD COLUMN IF NOT EXISTS sub_zones JSONB NOT NULL DEFAULT '["Kuruwita North", "Kahawatta Road Corridor"]'::jsonb,
  ADD COLUMN IF NOT EXISTS accepted_waste_streams JSONB NOT NULL DEFAULT '["plastic", "paper", "metal", "ewaste"]'::jsonb,
  ADD COLUMN IF NOT EXISTS operating_days JSONB NOT NULL DEFAULT '["MON", "TUE", "WED", "THU", "FRI"]'::jsonb,
  ADD COLUMN IF NOT EXISTS shift_start VARCHAR(16) NOT NULL DEFAULT '08:00 AM',
  ADD COLUMN IF NOT EXISTS shift_end VARCHAR(16) NOT NULL DEFAULT '05:30 PM';
