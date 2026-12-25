-- Schema changes between Payload 3.75 and 3.97 for this project.
-- Run against the database BEFORE deploying the upgrade: without the new column, admin login fails.
-- The changes only add objects, so the previous version keeps working. Safe to run more than once.
BEGIN;

ALTER TABLE "users" ADD COLUMN IF NOT EXISTS "reset_password_requested_at" timestamp(3) with time zone;

CREATE INDEX IF NOT EXISTS "certificates_locales_parent_id_idx" ON "certificates_locales" USING btree ("_parent_id");
CREATE INDEX IF NOT EXISTS "seo_locales_parent_id_idx" ON "seo_locales" USING btree ("_parent_id");
CREATE INDEX IF NOT EXISTS "services_items_locales_parent_id_idx" ON "services_items_locales" USING btree ("_parent_id");
CREATE INDEX IF NOT EXISTS "services_locales_parent_id_idx" ON "services_locales" USING btree ("_parent_id");
CREATE INDEX IF NOT EXISTS "settings_locales_parent_id_idx" ON "settings_locales" USING btree ("_parent_id");
CREATE INDEX IF NOT EXISTS "works_locales_parent_id_idx" ON "works_locales" USING btree ("_parent_id");

COMMIT;
