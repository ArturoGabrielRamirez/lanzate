/*
  Warnings:

  - Made the column `definition_id` on table `product_attributes` required. This step will fail if there are existing NULL values in that column.

*/
-- DropForeignKey
ALTER TABLE "product_attributes" DROP CONSTRAINT "product_attributes_definition_id_fkey";

-- AlterTable
ALTER TABLE "product_attributes" ALTER COLUMN "definition_id" SET NOT NULL;

-- AddForeignKey
ALTER TABLE "product_attributes" ADD CONSTRAINT "product_attributes_definition_id_fkey" FOREIGN KEY ("definition_id") REFERENCES "store_attribute_definitions"("id") ON DELETE RESTRICT ON UPDATE CASCADE;
