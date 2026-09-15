-- =============================================================================
-- OTP Codes Table Migration
-- =============================================================================
--
-- Run this file manually via Supabase SQL Editor or `supabase db push`.
-- This is NOT a Prisma migration — it manages a Supabase-native table used
-- for short-lived OTP verification codes (account deletion, critical operations).
--
-- Steps:
--   1. Open Supabase Dashboard > SQL Editor
--   2. Paste the contents of this file
--   3. Click "Run"
--
-- =============================================================================

-- Create the otp_codes table
CREATE TABLE IF NOT EXISTS otp_codes (
  id         uuid        PRIMARY KEY DEFAULT gen_random_uuid(),
  email      text        NOT NULL,
  code       text        NOT NULL,
  expires_at timestamptz NOT NULL,
  used       boolean     DEFAULT false,
  created_at timestamptz DEFAULT now()
);

-- Index for fast lookup by (email, code, used) — the exact query pattern
-- used in verifyOtpAction
CREATE INDEX IF NOT EXISTS idx_otp_codes_lookup
  ON otp_codes (email, code, used);

-- =============================================================================
-- Row-Level Security
-- =============================================================================
-- All reads and writes go through the service-role key (server-side only).
-- The anon key has no access, so end users cannot read or modify OTP codes.

ALTER TABLE otp_codes ENABLE ROW LEVEL SECURITY;

-- Allow INSERT only from service-role (server actions)
CREATE POLICY "service_role_insert_otp_codes"
  ON otp_codes
  FOR INSERT
  TO service_role
  WITH CHECK (true);

-- Allow UPDATE (to mark used = true) only from service-role
CREATE POLICY "service_role_update_otp_codes"
  ON otp_codes
  FOR UPDATE
  TO service_role
  USING (true)
  WITH CHECK (true);

-- Allow SELECT only from service-role (needed for verify lookup)
CREATE POLICY "service_role_select_otp_codes"
  ON otp_codes
  FOR SELECT
  TO service_role
  USING (true);
