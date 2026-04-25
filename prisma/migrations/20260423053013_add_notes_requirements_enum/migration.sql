/*
  Warnings:

  - You are about to drop the column `ask_for_order_notes` on the `store_pos_settings` table. All the data in the column will be lost.

*/
-- AlterTable
ALTER TABLE "store_pos_settings" DROP COLUMN "ask_for_order_notes",
ADD COLUMN     "notes_requirement" TEXT NOT NULL DEFAULT 'OPTIONAL';
