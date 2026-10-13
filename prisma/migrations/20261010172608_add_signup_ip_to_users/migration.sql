-- Baseline migration — captures a schema change that was already applied
-- directly to the shared dev database (recorded in `_prisma_migrations` as
-- `20261010172608_add_signup_ip_to_users`, finished 2026-10-10 17:26:09 UTC)
-- by a separate parallel session/branch whose migration file never made it
-- into this branch's `prisma/migrations/` directory or git history (checked
-- via `git log --all -S signup_ip_address` — no match anywhere).
--
-- This file documents that already-live state so `prisma migrate dev` stops
-- reporting drift on this branch; it is applied via `prisma migrate resolve
-- --applied` (recorded, not executed) because the columns already exist.
-- Column types/nullability confirmed via `information_schema.columns`.

-- AlterTable
ALTER TABLE "users" ADD COLUMN "signup_ip_address" TEXT,
ADD COLUMN "signup_user_agent" TEXT;
