-- CreateTable
CREATE TABLE "digital_download_grants" (
    "id" TEXT NOT NULL,
    "token" TEXT NOT NULL,
    "order_item_id" TEXT NOT NULL,
    "fulfillment_id" TEXT NOT NULL,
    "download_limit" INTEGER,
    "download_count" INTEGER NOT NULL DEFAULT 0,
    "revoked_at" TIMESTAMP(3),
    "email_sent_at" TIMESTAMP(3),
    "last_download_at" TIMESTAMP(3),
    "created_at" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updated_at" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "digital_download_grants_pkey" PRIMARY KEY ("id")
);

-- CreateIndex
CREATE UNIQUE INDEX "digital_download_grants_token_key" ON "digital_download_grants"("token");

-- CreateIndex
CREATE UNIQUE INDEX "digital_download_grants_order_item_id_key" ON "digital_download_grants"("order_item_id");

-- CreateIndex
CREATE INDEX "digital_download_grants_fulfillment_id_idx" ON "digital_download_grants"("fulfillment_id");

-- AddForeignKey
ALTER TABLE "digital_download_grants" ADD CONSTRAINT "digital_download_grants_order_item_id_fkey" FOREIGN KEY ("order_item_id") REFERENCES "order_items"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "digital_download_grants" ADD CONSTRAINT "digital_download_grants_fulfillment_id_fkey" FOREIGN KEY ("fulfillment_id") REFERENCES "order_fulfillments"("id") ON DELETE CASCADE ON UPDATE CASCADE;
