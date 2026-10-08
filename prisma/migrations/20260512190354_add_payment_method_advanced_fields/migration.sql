-- AlterTable
ALTER TABLE "branch_payment_methods" ADD COLUMN     "card_brands" TEXT,
ADD COLUMN     "pos_show_brands" BOOLEAN NOT NULL DEFAULT true,
ADD COLUMN     "pos_show_collection_card" BOOLEAN NOT NULL DEFAULT true,
ADD COLUMN     "pos_show_qr" BOOLEAN NOT NULL DEFAULT true,
ADD COLUMN     "pos_show_share_buttons" BOOLEAN NOT NULL DEFAULT true,
ADD COLUMN     "qr_image_url" TEXT;
