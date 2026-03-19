-- AlterTable
ALTER TABLE "email_change_requests" ADD COLUMN     "new_email_confirmed" BOOLEAN NOT NULL DEFAULT false,
ADD COLUMN     "new_email_confirmed_at" TIMESTAMP(3),
ADD COLUMN     "old_email_confirmed" BOOLEAN NOT NULL DEFAULT false,
ADD COLUMN     "old_email_confirmed_at" TIMESTAMP(3);
