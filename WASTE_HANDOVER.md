# Waste module handover

Activity mounts WasteNavigator with MyListings as the initial screen. The List Waste button and dashboard shortcut open AddListing. App.tsx loads Inter and Poppins. Recycle remains the default.

Collection requests use /api/waste/requests. RequestDetails polls every 15 seconds while focused. The QR encodes the request UUID. Confirm the collector scanner accepts this format before rollout.

For Neon, check the migration history first. The design migration in this branch is database/migrations/015_waste_module_designs.sql. Migration 013 creates content flags. The backend migration runner reads backend/migrations separately. Confirm the users table exists and resolve orphaned listings before applying database/migrations/016_waste_listing_owner.sql. It skips the existing foreign key from backend migration 005.

No shared backend TypeScript files changed in this update. Existing integration points include backend/src/routes/index.ts, routes/waste.routes.ts, controllers/waste.controller.ts, services/waste.service.ts and validators/waste.validator.ts under backend/src.

Before release, verify History with a valid session, camera draft creation, edit and publish, listing details, single and multi-listing pickup, timeline, QR, sharing, cancellation, deletion and offline retry.
