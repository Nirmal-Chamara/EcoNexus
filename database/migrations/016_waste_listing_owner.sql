-- Run after backend/migrations/001_auth.sql creates users.
-- Existing installations from backend/migrations/005 already have this FK.
DO $$
BEGIN
  IF NOT EXISTS (
    SELECT 1 FROM pg_constraint c
    JOIN pg_attribute a ON a.attrelid = c.conrelid AND a.attname = 'user_id'
    WHERE c.conrelid = 'waste_listings'::regclass
      AND c.confrelid = 'users'::regclass
      AND c.contype = 'f' AND c.conkey = ARRAY[a.attnum]
  ) THEN
    ALTER TABLE waste_listings ADD CONSTRAINT waste_listings_user_id_fkey
      FOREIGN KEY (user_id) REFERENCES users(id);
  END IF;
END $$;
