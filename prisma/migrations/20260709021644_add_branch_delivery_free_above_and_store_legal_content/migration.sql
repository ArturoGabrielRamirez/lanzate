-- Add delivery_free_above to Branch model
-- Allows per-branch free-shipping threshold override on top of the store-level shippingFreeAbove.

-- AlterTable
ALTER TABLE "branches" ADD COLUMN "delivery_free_above" DECIMAL(10,2);

-- Create StoreLegalDocType enum
-- Scoped to per-store legal docs; intentionally separate from platform LegalDocType.

-- CreateEnum
CREATE TYPE "store_legal_doc_type" AS ENUM ('SALES_TERMS');

-- CreateTable: store_legal_contents
-- Each store can have one record per docType (enforced by unique constraint).

CREATE TABLE "store_legal_contents" (
    "id" TEXT NOT NULL,
    "store_id" TEXT NOT NULL,
    "doc_type" "store_legal_doc_type" NOT NULL,
    "content" TEXT NOT NULL,
    "version" INTEGER NOT NULL DEFAULT 1,
    "published_at" TIMESTAMP(3),
    "created_at" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updated_at" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "store_legal_contents_pkey" PRIMARY KEY ("id")
);

-- AddForeignKey
ALTER TABLE "store_legal_contents" ADD CONSTRAINT "store_legal_contents_store_id_fkey"
    FOREIGN KEY ("store_id") REFERENCES "stores"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- CreateUniqueIndex
CREATE UNIQUE INDEX "store_legal_contents_store_id_doc_type_key"
    ON "store_legal_contents"("store_id", "doc_type");

-- CreateIndex
CREATE INDEX "store_legal_contents_store_id_idx"
    ON "store_legal_contents"("store_id");
