-- CreateEnum
CREATE TYPE "LegalDocType" AS ENUM ('TERMS', 'PRIVACY', 'COOKIES');

-- AlterTable
ALTER TABLE "users" ADD COLUMN     "terms_accepted_version" INTEGER NOT NULL DEFAULT 0;

-- CreateTable
CREATE TABLE "legal_contents" (
    "id" TEXT NOT NULL,
    "docType" "LegalDocType" NOT NULL,
    "content" TEXT NOT NULL,
    "version" INTEGER NOT NULL DEFAULT 1,
    "published_at" TIMESTAMP(3),
    "created_at" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updated_at" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "legal_contents_pkey" PRIMARY KEY ("id")
);

-- CreateIndex
CREATE UNIQUE INDEX "legal_contents_docType_key" ON "legal_contents"("docType");

-- CreateIndex
CREATE INDEX "legal_contents_docType_idx" ON "legal_contents"("docType");
