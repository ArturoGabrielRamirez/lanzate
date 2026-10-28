-- CreateTable
CREATE TABLE "sale_event_variants" (
    "id" TEXT NOT NULL,
    "sale_event_id" TEXT NOT NULL,
    "variant_id" TEXT NOT NULL,
    "created_at" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "sale_event_variants_pkey" PRIMARY KEY ("id")
);

-- CreateIndex
CREATE INDEX "sale_event_variants_sale_event_id_idx" ON "sale_event_variants"("sale_event_id");

-- CreateIndex
CREATE INDEX "sale_event_variants_variant_id_idx" ON "sale_event_variants"("variant_id");

-- CreateIndex
CREATE UNIQUE INDEX "sale_event_variants_sale_event_id_variant_id_key" ON "sale_event_variants"("sale_event_id", "variant_id");

-- AddForeignKey
ALTER TABLE "sale_event_variants" ADD CONSTRAINT "sale_event_variants_sale_event_id_fkey" FOREIGN KEY ("sale_event_id") REFERENCES "sale_events"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "sale_event_variants" ADD CONSTRAINT "sale_event_variants_variant_id_fkey" FOREIGN KEY ("variant_id") REFERENCES "product_variants"("id") ON DELETE CASCADE ON UPDATE CASCADE;
