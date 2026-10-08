-- Shared barcode lookup cache across all tenants.
-- Stores product catalog data indexed by EAN barcode.
-- No personal data — cross-tenant sharing is safe.
CREATE TABLE "barcode_cache" (
    "barcode"     TEXT         NOT NULL,
    "name"        TEXT         NOT NULL,
    "brand"       TEXT,
    "description" TEXT,
    "image_url"   TEXT,
    "quantity"    TEXT,
    "source"      TEXT         NOT NULL,
    "hit_count"   INTEGER      NOT NULL DEFAULT 1,
    "created_at"  TIMESTAMPTZ  NOT NULL DEFAULT NOW(),
    "updated_at"  TIMESTAMPTZ  NOT NULL DEFAULT NOW(),

    CONSTRAINT "barcode_cache_pkey" PRIMARY KEY ("barcode")
);
