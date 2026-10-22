-- AlterTable
ALTER TABLE "product_attributes" ADD COLUMN     "definition_id" TEXT;

-- CreateTable
CREATE TABLE "store_attribute_definitions" (
    "id" TEXT NOT NULL,
    "store_id" TEXT NOT NULL,
    "name" TEXT NOT NULL,
    "normalized_name" TEXT NOT NULL,
    "type" "AttributeType" NOT NULL,
    "created_at" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updated_at" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "store_attribute_definitions_pkey" PRIMARY KEY ("id")
);

-- CreateIndex
CREATE INDEX "store_attribute_definitions_store_id_idx" ON "store_attribute_definitions"("store_id");

-- CreateIndex
CREATE UNIQUE INDEX "store_attribute_definitions_store_id_normalized_name_key" ON "store_attribute_definitions"("store_id", "normalized_name");

-- CreateIndex
CREATE INDEX "product_attributes_definition_id_idx" ON "product_attributes"("definition_id");

-- AddForeignKey
ALTER TABLE "product_attributes" ADD CONSTRAINT "product_attributes_definition_id_fkey" FOREIGN KEY ("definition_id") REFERENCES "store_attribute_definitions"("id") ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "store_attribute_definitions" ADD CONSTRAINT "store_attribute_definitions_store_id_fkey" FOREIGN KEY ("store_id") REFERENCES "stores"("id") ON DELETE CASCADE ON UPDATE CASCADE;
