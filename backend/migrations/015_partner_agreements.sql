CREATE TABLE partner_directory (
 user_id uuid PRIMARY KEY REFERENCES users(id) ON DELETE CASCADE,
 address text NOT NULL, phone varchar(24) NOT NULL,
 location geometry(Point,4326) NOT NULL,
 rates varchar(500) NOT NULL DEFAULT '',
 offers_pickup boolean NOT NULL DEFAULT false,
 published boolean NOT NULL DEFAULT true
);
ALTER TABLE pickup_requests ADD COLUMN target_partner uuid REFERENCES users(id),
 ADD COLUMN transport text NOT NULL DEFAULT 'pickup' CHECK (transport IN ('pickup','dropoff')),
 ADD COLUMN contact_phone varchar(24);
CREATE TABLE pickup_agreements (
 id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
 request_id uuid NOT NULL REFERENCES pickup_requests(id) ON DELETE CASCADE,
 stage text NOT NULL CHECK(stage IN ('collection','delivery')),
 requester uuid NOT NULL REFERENCES users(id),
 partner uuid NOT NULL REFERENCES users(id),
 requester_ok boolean NOT NULL DEFAULT false,
 partner_ok boolean NOT NULL DEFAULT false,
 state text NOT NULL DEFAULT 'waiting' CHECK(state IN ('waiting','accepted','closed')),
 created_at timestamptz NOT NULL DEFAULT now(),
 CHECK(requester<>partner)
);
CREATE UNIQUE INDEX unique_open_discussion ON pickup_agreements(request_id,stage,partner) WHERE state <> 'closed';
CREATE UNIQUE INDEX single_accepted_deal ON pickup_agreements(request_id,stage) WHERE state='accepted';
CREATE INDEX partner_deals ON pickup_agreements(partner,state);
CREATE INDEX requester_deals ON pickup_agreements(requester,state);
