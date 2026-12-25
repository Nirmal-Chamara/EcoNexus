-- Keep official credentials separate from the platform membership ID.
CREATE SEQUENCE econexus_collector_seq;
CREATE SEQUENCE econexus_center_seq;
CREATE SEQUENCE econexus_household_seq;
ALTER TABLE users ADD COLUMN member_no text UNIQUE;

CREATE FUNCTION issue_econexus_number() RETURNS trigger LANGUAGE plpgsql AS $$
DECLARE
  prefix text;
  serial_no bigint;
BEGIN
  IF TG_OP = 'UPDATE' AND OLD.role = NEW.role AND OLD.member_no IS NOT NULL THEN
    NEW.member_no := OLD.member_no;
    RETURN NEW;
  END IF;
  NEW.member_no := NULL;
  IF NEW.status <> 'ACTIVE' THEN RETURN NEW; END IF;
  CASE NEW.role
    WHEN 'COLLECTOR' THEN prefix := 'COL'; serial_no := nextval('econexus_collector_seq');
    WHEN 'RECYCLING_CENTER' THEN prefix := 'CTR'; serial_no := nextval('econexus_center_seq');
    WHEN 'USER' THEN prefix := 'USR'; serial_no := nextval('econexus_household_seq');
    ELSE RETURN NEW;
  END CASE;
  NEW.member_no := prefix || '-' || lpad(serial_no::text, greatest(6,length(serial_no::text)), '0');
  RETURN NEW;
END $$;
CREATE TRIGGER assign_member_no BEFORE INSERT OR UPDATE OF status,role,member_no ON users
 FOR EACH ROW EXECUTE FUNCTION issue_econexus_number();
UPDATE users SET member_no=NULL WHERE status='ACTIVE' AND role<>'ADMIN';

ALTER TABLE verification_requests ADD COLUMN evidence_version uuid;
CREATE TABLE verification_files (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  verification_id uuid NOT NULL REFERENCES verification_requests(id) ON DELETE CASCADE,
  mime text NOT NULL CHECK (mime IN ('application/pdf','image/jpeg','image/png')),
  content bytea NOT NULL CHECK(octet_length(content) BETWEEN 1 AND 5242880),
  uploaded_at timestamptz NOT NULL DEFAULT now()
);
CREATE INDEX verification_files_application ON verification_files(verification_id);
