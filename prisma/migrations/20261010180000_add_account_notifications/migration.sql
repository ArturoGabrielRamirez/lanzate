-- CreateEnum
CREATE TYPE "AccountNotificationType" AS ENUM ('EMPLOYEE_INVITE_ACCEPTED', 'EMPLOYEE_INVITE_REJECTED', 'ADDED_TO_STORE', 'PLAN_CHANGED', 'PLAN_ACTIVATED', 'PLAN_CANCELLED');

-- CreateTable
CREATE TABLE "account_notifications" (
    "id" TEXT NOT NULL,
    "user_id" TEXT NOT NULL,
    "type" "AccountNotificationType" NOT NULL,
    "payload" JSONB NOT NULL DEFAULT '{}',
    "read_at" TIMESTAMP(3),
    "created_at" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "account_notifications_pkey" PRIMARY KEY ("id")
);

-- CreateIndex
CREATE INDEX "account_notifications_user_id_read_at_idx" ON "account_notifications"("user_id", "read_at");

-- AddForeignKey
ALTER TABLE "account_notifications" ADD CONSTRAINT "account_notifications_user_id_fkey" FOREIGN KEY ("user_id") REFERENCES "users"("id") ON DELETE CASCADE ON UPDATE CASCADE;
