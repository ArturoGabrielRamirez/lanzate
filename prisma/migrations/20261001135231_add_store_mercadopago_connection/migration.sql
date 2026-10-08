-- CreateEnum
CREATE TYPE "MpConnectionStatus" AS ENUM ('PENDING', 'CONNECTED', 'NEEDS_REAUTH', 'DISCONNECTED');

-- CreateTable
CREATE TABLE "store_mercadopago_connections" (
    "id" TEXT NOT NULL,
    "store_id" TEXT NOT NULL,
    "status" "MpConnectionStatus" NOT NULL DEFAULT 'PENDING',
    "mp_seller_user_id" TEXT,
    "access_token_encrypted" TEXT,
    "refresh_token_encrypted" TEXT,
    "token_expires_at" TIMESTAMP(3),
    "public_key" TEXT,
    "verification_status" TEXT,
    "connected_at" TIMESTAMP(3),
    "disconnected_at" TIMESTAMP(3),
    "created_at" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updated_at" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "store_mercadopago_connections_pkey" PRIMARY KEY ("id")
);

-- CreateIndex
CREATE UNIQUE INDEX "store_mercadopago_connections_store_id_key" ON "store_mercadopago_connections"("store_id");

-- CreateIndex
CREATE UNIQUE INDEX "store_mercadopago_connections_mp_seller_user_id_key" ON "store_mercadopago_connections"("mp_seller_user_id");

-- CreateIndex
CREATE INDEX "store_mercadopago_connections_mp_seller_user_id_idx" ON "store_mercadopago_connections"("mp_seller_user_id");

-- AddForeignKey
ALTER TABLE "store_mercadopago_connections" ADD CONSTRAINT "store_mercadopago_connections_store_id_fkey" FOREIGN KEY ("store_id") REFERENCES "stores"("id") ON DELETE CASCADE ON UPDATE CASCADE;
