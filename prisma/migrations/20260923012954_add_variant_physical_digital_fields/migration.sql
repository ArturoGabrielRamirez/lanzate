-- DropForeignKey
ALTER TABLE "batch_adjustments" DROP CONSTRAINT "batch_adjustments_approved_by_id_fkey";

-- DropForeignKey
ALTER TABLE "orders" DROP CONSTRAINT "orders_user_id_fkey";

-- AlterTable
ALTER TABLE "product_variants" ADD COLUMN     "depth" DOUBLE PRECISION,
ADD COLUMN     "depth_unit" VARCHAR(5),
ADD COLUMN     "download_limit" INTEGER,
ADD COLUMN     "download_url" TEXT,
ADD COLUMN     "expiration_date" TIMESTAMP(3),
ADD COLUMN     "file_name" TEXT,
ADD COLUMN     "file_size" INTEGER,
ADD COLUMN     "file_type" TEXT,
ADD COLUMN     "height" DOUBLE PRECISION,
ADD COLUMN     "height_unit" VARCHAR(5),
ADD COLUMN     "weight" DOUBLE PRECISION,
ADD COLUMN     "weight_unit" VARCHAR(5),
ADD COLUMN     "width" DOUBLE PRECISION,
ADD COLUMN     "width_unit" VARCHAR(5);

-- AddForeignKey
ALTER TABLE "orders" ADD CONSTRAINT "orders_user_id_fkey" FOREIGN KEY ("user_id") REFERENCES "users"("id") ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "batch_adjustments" ADD CONSTRAINT "batch_adjustments_approved_by_id_fkey" FOREIGN KEY ("approved_by_id") REFERENCES "users"("id") ON DELETE SET NULL ON UPDATE CASCADE;
