-- CreateEnum
CREATE TYPE "LikeTarget" AS ENUM ('PRODUCT', 'STORE');

-- CreateEnum
CREATE TYPE "LikeAction" AS ENUM ('LIKED', 'UNLIKED');

-- DropForeignKey
ALTER TABLE "product_likes" DROP CONSTRAINT "product_likes_product_id_fkey";

-- CreateTable
CREATE TABLE "store_likes" (
    "id" TEXT NOT NULL,
    "user_id" TEXT NOT NULL,
    "store_id" TEXT NOT NULL,
    "created_at" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "store_likes_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "like_events" (
    "id" TEXT NOT NULL,
    "user_id" TEXT NOT NULL,
    "target_type" "LikeTarget" NOT NULL,
    "store_id" TEXT NOT NULL,
    "product_id" TEXT,
    "action" "LikeAction" NOT NULL,
    "created_at" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "like_events_pkey" PRIMARY KEY ("id")
);

-- CreateIndex
CREATE INDEX "store_likes_user_id_idx" ON "store_likes"("user_id");

-- CreateIndex
CREATE INDEX "store_likes_store_id_idx" ON "store_likes"("store_id");

-- CreateIndex
CREATE UNIQUE INDEX "store_likes_user_id_store_id_key" ON "store_likes"("user_id", "store_id");

-- CreateIndex
CREATE INDEX "like_events_user_id_created_at_idx" ON "like_events"("user_id", "created_at");

-- CreateIndex
CREATE INDEX "like_events_store_id_created_at_idx" ON "like_events"("store_id", "created_at");

-- CreateIndex
CREATE INDEX "like_events_product_id_created_at_idx" ON "like_events"("product_id", "created_at");

-- AddForeignKey
ALTER TABLE "product_likes" ADD CONSTRAINT "product_likes_product_id_fkey" FOREIGN KEY ("product_id") REFERENCES "products"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "store_likes" ADD CONSTRAINT "store_likes_user_id_fkey" FOREIGN KEY ("user_id") REFERENCES "users"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "store_likes" ADD CONSTRAINT "store_likes_store_id_fkey" FOREIGN KEY ("store_id") REFERENCES "stores"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- A PRODUCT event must say which product (Prisma cannot express this check)
ALTER TABLE "like_events" ADD CONSTRAINT "like_events_product_required" CHECK ("target_type" <> 'PRODUCT' OR "product_id" IS NOT NULL);
