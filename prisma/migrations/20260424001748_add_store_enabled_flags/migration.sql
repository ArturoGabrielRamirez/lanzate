-- AlterTable
ALTER TABLE "stores" ADD COLUMN     "is_enabled" BOOLEAN NOT NULL DEFAULT true,
ADD COLUMN     "storefront_enabled" BOOLEAN NOT NULL DEFAULT true;
