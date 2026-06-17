-- Add non-destructive crop coordinate columns to product_images
ALTER TABLE "product_images"
  ADD COLUMN IF NOT EXISTS "crop_x"      DOUBLE PRECISION,
  ADD COLUMN IF NOT EXISTS "crop_y"      DOUBLE PRECISION,
  ADD COLUMN IF NOT EXISTS "crop_width"  DOUBLE PRECISION,
  ADD COLUMN IF NOT EXISTS "crop_height" DOUBLE PRECISION,
  ADD COLUMN IF NOT EXISTS "crop_scale"  DOUBLE PRECISION;
