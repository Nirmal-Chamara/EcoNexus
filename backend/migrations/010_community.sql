CREATE TABLE community_offers (
 id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
 owner_id uuid NOT NULL REFERENCES users(id) ON DELETE CASCADE,
 title varchar(90) NOT NULL,
 area varchar(80) NOT NULL,
 description varchar(500) NOT NULL,
 kind text NOT NULL CHECK(kind IN ('donate','reuse')),
 closed boolean NOT NULL DEFAULT false,
 created_at timestamptz NOT NULL DEFAULT now()
);
CREATE TABLE offer_messages (
 id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
 offer_id uuid NOT NULL REFERENCES community_offers(id) ON DELETE CASCADE,
 visitor_id uuid NOT NULL REFERENCES users(id) ON DELETE CASCADE,
 sender_id uuid NOT NULL REFERENCES users(id) ON DELETE CASCADE,
 body varchar(500) NOT NULL,
 created_at timestamptz NOT NULL DEFAULT now()
);
CREATE INDEX offer_threads ON offer_messages(offer_id, visitor_id, created_at);

CREATE TABLE paper_sprint (
 user_id uuid PRIMARY KEY REFERENCES users(id) ON DELETE CASCADE,
 joined_at timestamptz NOT NULL DEFAULT now()
);

-- One row per partner-issued code. Never expose unclaimed codes to clients.
CREATE TABLE partner_vouchers (
 id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
 title varchar(120) NOT NULL,
 code text UNIQUE NOT NULL,
 cost integer NOT NULL CHECK(cost > 0),
 expires_at timestamptz NOT NULL,
 redeemed_by uuid REFERENCES users(id),
 redeemed_at timestamptz,
 CHECK ((redeemed_by IS NULL) = (redeemed_at IS NULL))
);
CREATE INDEX voucher_owner ON partner_vouchers(redeemed_by);
