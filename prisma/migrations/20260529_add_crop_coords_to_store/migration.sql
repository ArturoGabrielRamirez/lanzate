-- Add non-destructive crop coordinate columns to stores
ALTER TABLE "stores"
  ADD COLUMN IF NOT EXISTS "logo_crop"   JSONB,
  ADD COLUMN IF NOT EXISTS "banner_crop" JSONB;
