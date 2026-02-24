-- AlterTable
ALTER TABLE "product_variants" ADD COLUMN     "barcode" TEXT;

-- CreateTable
CREATE TABLE "physical_products" (
    "id" TEXT NOT NULL,
    "product_id" TEXT NOT NULL,
    "weight" DOUBLE PRECISION,
    "weight_unit" VARCHAR(5),
    "width" DOUBLE PRECISION,
    "width_unit" VARCHAR(5),
    "height" DOUBLE PRECISION,
    "height_unit" VARCHAR(5),
    "depth" DOUBLE PRECISION,
    "depth_unit" VARCHAR(5),
    "created_at" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updated_at" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "physical_products_pkey" PRIMARY KEY ("id")
);

-- CreateIndex
CREATE UNIQUE INDEX "physical_products_product_id_key" ON "physical_products"("product_id");

-- CreateIndex
CREATE INDEX "physical_products_product_id_idx" ON "physical_products"("product_id");

-- AddForeignKey
ALTER TABLE "physical_products" ADD CONSTRAINT "physical_products_product_id_fkey" FOREIGN KEY ("product_id") REFERENCES "products"("id") ON DELETE CASCADE ON UPDATE CASCADE;
