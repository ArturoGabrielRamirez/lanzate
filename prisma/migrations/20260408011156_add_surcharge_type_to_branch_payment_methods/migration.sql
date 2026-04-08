/*
  Warnings:

  - You are about to drop the column `surcharge_rate` on the `branch_payment_methods` table. All the data in the column will be lost.

*/
-- CreateEnum
CREATE TYPE "SurchargeType" AS ENUM ('PERCENTAGE', 'FIXED');

-- AlterTable
ALTER TABLE "branch_payment_methods" DROP COLUMN "surcharge_rate",
ADD COLUMN     "surcharge_type" "SurchargeType" NOT NULL DEFAULT 'PERCENTAGE',
ADD COLUMN     "surcharge_value" DECIMAL(10,2) NOT NULL DEFAULT 0;
