-- =============================================================================
-- Account Deletion Auto-Anonymization — pg_cron Setup
-- =============================================================================
--
-- Run this file manually via Supabase SQL Editor.
-- This is NOT a Prisma migration — it sets up a pg_cron job that anonymizes
-- accounts whose deletion grace period has expired.
--
-- Prerequisites:
--   • pg_cron must be enabled in your Supabase project.
--     Go to: Supabase Dashboard → Database → Extensions → search "pg_cron" → Enable.
--     This extension is available on Supabase Pro plans and self-hosted instances.
--
-- Steps:
--   1. Open Supabase Dashboard > SQL Editor
--   2. Paste the contents of this file
--   3. Choose ONE schedule block below (Section 3 or Section 4) — never run both
--   4. Click "Run"
--
-- To unschedule a running job, run one of the following:
--   SELECT cron.unschedule('anonymize-deletions');        -- production job
--   SELECT cron.unschedule('anonymize-deletions-test');   -- test job
--
-- Column names used below are the actual PostgreSQL column names from the
-- Prisma migration (snake_case via @map decorators in schema.prisma):
--   Table:  "users"
--   Fields: "deletion_scheduled_at", "is_anonymized", "anonymized_at",
--           "account_locked_until", "deletion_reason", "deletion_ip_address",
--           "deletion_user_agent", "display_name", "profile_bio", "location",
--           "profile_is_public", "show_activity", "show_location",
--           "show_liked_products", "show_comments", "birth_date"
--   Log table:  "user_deletion_logs"
--   Log fields: "id", "user_id", "action", "created_at"
--   Invitation table: "store_invitations"
--   Invitation fields: "email", "status"
--
-- NOT handled here: "avatar_url" / "banner_url". Those point to real files
-- in Supabase Storage — nulling the column here would orphan the file
-- without deleting it. They're cleared by the app-layer
-- /api/profile/purge-anonymized-media cron (purgeAnonymizedProfileMediaService),
-- which deletes the Storage object first and only then clears the column.
--
-- =============================================================================


-- =============================================================================
-- Section 1 — Extension
-- =============================================================================
-- Requires pg_cron to be enabled in Supabase Dashboard → Database → Extensions.
-- On Supabase Pro this is available as a first-party extension.
-- On self-hosted PostgreSQL, install via: CREATE EXTENSION pg_cron;

CREATE EXTENSION IF NOT EXISTS pg_cron;


-- =============================================================================
-- Section 2 — Anonymization Function
-- =============================================================================
-- Finds all "users" rows whose deletion grace period has expired
-- (deletion_scheduled_at <= now()) and have not yet been anonymized,
-- then zeroes out PII (including the public-profile fields: display name,
-- bio, location, and the profile-visibility toggles), marks the account as
-- anonymized, locks it for the GDPR retention window (7 years), deletes any
-- pending employee invitation addressed to the account's (pre-anonymization)
-- email, deactivates any active StoreEmployee membership the account holds
-- at OTHER stores, and writes an audit log entry.
--
-- Pending invitations are matched by email (StoreInvitation has no FK to
-- the invitee — they may not even have an account yet), so they have to be
-- deleted BEFORE the email column is overwritten below, using the email
-- captured by the FOR loop. Left alone, a stale PENDING invitation would
-- keep pointing at an email that's now free to be claimed by a different,
-- unrelated signup. Accepted/cancelled/expired invitations are untouched —
-- only PENDING ones carry this risk.
--
-- StoreEmployee is matched by user_id (a real FK), so it isn't time-
-- sensitive like the invitation cleanup above, but it's handled here too:
-- same "fired" shape (is_active = false, fired_at = now()) that
-- softDeleteStoreEmployeeData already uses when an owner manually removes
-- an employee — without this, an anonymized account keeps showing up as an
-- active employee of someone else's store forever (they can't log in to
-- use it, since their Auth user gets purged too, but the stale membership
-- row and its permissions linger).
--
-- This function is idempotent: re-running it will not re-process already
-- anonymized accounts because of the "is_anonymized = false" filter.

CREATE OR REPLACE FUNCTION anonymize_pending_deletions()
RETURNS void
LANGUAGE plpgsql
AS $$
DECLARE
  rec RECORD;
BEGIN
  -- Iterate over every expired-but-not-yet-anonymized account
  FOR rec IN
    SELECT id, email
    FROM "users"
    WHERE "deletion_scheduled_at" <= now()
      AND "is_anonymized" = false
  LOOP
    -- Delete pending employee invitations addressed to this account's
    -- current email — must run before the UPDATE below overwrites it.
    DELETE FROM "store_invitations"
    WHERE "email" = rec.email
      AND "status" = 'PENDING';

    -- Deactivate any active employee membership this account holds at
    -- other stores — same shape as a manual removal by the store owner.
    UPDATE "store_employees"
    SET
      "is_active" = false,
      "fired_at"  = now()
    WHERE "user_id" = rec.id
      AND "is_active" = true;

    -- Zero out PII fields and lock the account
    UPDATE "users"
    SET
      -- Replace email with a deterministic placeholder so UNIQUE constraint holds
      "email"                  = 'deleted-' || rec.id || '@deleted.local',
      -- Clear username PII (keep id-based value so UNIQUE constraint holds)
      "username"               = 'deleted_' || rec.id,
      -- Clear free-text PII gathered during the deletion request
      "deletion_reason"        = NULL,
      "deletion_ip_address"    = NULL,
      "deletion_user_agent"    = NULL,
      -- Clear public-profile PII (avatar_url/banner_url excluded — see note
      -- above, they're purged by the app-layer cron instead)
      "display_name"           = NULL,
      "profile_bio"            = NULL,
      "location"               = NULL,
      -- Clear the date of birth collected at terms acceptance (age check).
      -- "terms_accepted_at" / "terms_accepted_version" are kept on purpose:
      -- they are the proof that the terms were accepted, not personal data.
      "birth_date"             = NULL,
      -- Switch off every profile-visibility toggle as defense in depth
      "profile_is_public"      = false,
      "show_activity"          = false,
      "show_location"          = false,
      "show_liked_products"    = false,
      "show_comments"          = false,
      -- Mark as anonymized and set timestamps
      "is_anonymized"          = true,
      "anonymized_at"          = now(),
      -- Lock the account for 7 years per GDPR retention policy
      "account_locked_until"   = now() + interval '7 years'
    WHERE "id" = rec.id;

    -- Write an audit log entry for this anonymization event
    INSERT INTO "user_deletion_logs" (
      "id",
      "user_id",
      "action",
      "created_at"
    ) VALUES (
      gen_random_uuid()::text,
      rec.id,
      'EXECUTE',
      now()
    );
  END LOOP;
END;
$$;


-- =============================================================================
-- Section 3 — Production Schedule (COMMENTED OUT — uncomment in production)
-- =============================================================================
-- Runs once daily at 03:00 UTC. Uncomment this block when deploying to prod.
-- Make sure Section 4 (test schedule) is NOT active at the same time.
--
-- SELECT cron.schedule(
--   'anonymize-deletions',
--   '0 3 * * *',
--   'SELECT anonymize_pending_deletions();'
-- );


-- =============================================================================
-- Section 4 — Test Schedule (ACTIVE — DISABLE IN PRODUCTION)
-- =============================================================================
-- Runs every minute so you can verify the function works quickly in staging/dev.
-- Comment out or remove this block before deploying to production.
-- Never run both Section 3 and Section 4 at the same time.

SELECT cron.schedule(
  'anonymize-deletions-test',
  '* * * * *',
  'SELECT anonymize_pending_deletions();'
);
