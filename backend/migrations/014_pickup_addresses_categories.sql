ALTER TABLE pickup_requests ALTER COLUMN pickup_location DROP NOT NULL;
CREATE TABLE waste_listing_extra_categories (
 listing_id uuid REFERENCES waste_listings(id) ON DELETE CASCADE,
 category_id int REFERENCES waste_categories(id),
 PRIMARY KEY(listing_id, category_id)
);
CREATE VIEW listing_materials AS
 SELECT id AS listing_id,category_id FROM waste_listings
 UNION ALL SELECT listing_id,category_id FROM waste_listing_extra_categories;
