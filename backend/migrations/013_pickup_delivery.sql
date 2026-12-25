ALTER TABLE pickup_requests ADD COLUMN delivery_center_id uuid REFERENCES users(id);
CREATE INDEX pickup_delivery_queue ON pickup_requests(delivery_center_id,status);
ALTER TABLE intake_records ADD COLUMN pickup_id uuid REFERENCES pickup_requests(id);
CREATE UNIQUE INDEX intake_pickup_material ON intake_records(pickup_id,category_id) WHERE pickup_id IS NOT NULL;
