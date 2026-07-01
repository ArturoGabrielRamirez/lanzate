-- AlterTable
ALTER TABLE "users" ADD COLUMN     "account_locked_until" TIMESTAMP(3),
ADD COLUMN     "anonymized_at" TIMESTAMP(3),
ADD COLUMN     "avatar_url" TEXT,
ADD COLUMN     "banner_url" TEXT,
ADD COLUMN     "deletion_cancelled_at" TIMESTAMP(3),
ADD COLUMN     "deletion_cancelled_reason" TEXT,
ADD COLUMN     "deletion_ip_address" TEXT,
ADD COLUMN     "deletion_reason" TEXT,
ADD COLUMN     "deletion_requested_at" TIMESTAMP(3),
ADD COLUMN     "deletion_scheduled_at" TIMESTAMP(3),
ADD COLUMN     "deletion_user_agent" TEXT,
ADD COLUMN     "is_anonymized" BOOLEAN NOT NULL DEFAULT false,
ADD COLUMN     "is_deletion_cancelled" BOOLEAN NOT NULL DEFAULT false;

-- CreateTable
CREATE TABLE "user_deletion_logs" (
    "id" TEXT NOT NULL,
    "user_id" TEXT NOT NULL,
    "action" TEXT NOT NULL,
    "reason" TEXT,
    "ip_address" TEXT,
    "user_agent" TEXT,
    "additional_data" JSONB,
    "created_at" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "user_deletion_logs_pkey" PRIMARY KEY ("id")
);

-- CreateIndex
CREATE INDEX "user_deletion_logs_user_id_idx" ON "user_deletion_logs"("user_id");

-- CreateIndex
CREATE INDEX "user_deletion_logs_action_idx" ON "user_deletion_logs"("action");

-- AddForeignKey
ALTER TABLE "user_deletion_logs" ADD CONSTRAINT "user_deletion_logs_user_id_fkey" FOREIGN KEY ("user_id") REFERENCES "users"("id") ON DELETE CASCADE ON UPDATE CASCADE;
