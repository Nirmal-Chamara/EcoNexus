CREATE OR REPLACE FUNCTION issue_econexus_number() RETURNS trigger LANGUAGE plpgsql AS $$
DECLARE
  prefix text;
  serial_no bigint;
BEGIN
  IF TG_OP = 'UPDATE' AND OLD.role = NEW.role AND OLD.member_no IS NOT NULL THEN
    NEW.member_no := OLD.member_no;
    RETURN NEW;
  END IF;
  NEW.member_no := NULL;
  IF NEW.status <> 'ACTIVE' AND NOT (
    NEW.status = 'PENDING_VERIFICATION' AND NEW.role IN ('COLLECTOR','RECYCLING_CENTER')
  ) THEN RETURN NEW; END IF;
  CASE NEW.role
    WHEN 'COLLECTOR' THEN prefix := 'COL'; serial_no := nextval('econexus_collector_seq');
    WHEN 'RECYCLING_CENTER' THEN prefix := 'CTR'; serial_no := nextval('econexus_center_seq');
    WHEN 'USER' THEN prefix := 'USR'; serial_no := nextval('econexus_household_seq');
    ELSE RETURN NEW;
  END CASE;
  NEW.member_no := prefix || '-' || lpad(serial_no::text, greatest(6,length(serial_no::text)), '0');
  RETURN NEW;
END $$;

UPDATE users SET member_no=NULL
WHERE member_no IS NULL AND status='PENDING_VERIFICATION'
  AND role IN ('COLLECTOR','RECYCLING_CENTER');
