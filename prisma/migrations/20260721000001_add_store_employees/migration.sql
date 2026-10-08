-- CreateEnum
CREATE TYPE "StoreEmployeeRole" AS ENUM ('MANAGER', 'EMPLOYEE');

-- CreateEnum
CREATE TYPE "StoreInvitationStatus" AS ENUM ('PENDING', 'ACCEPTED', 'CANCELLED', 'EXPIRED');

-- CreateTable
CREATE TABLE "store_employees" (
    "id" TEXT NOT NULL,
    "store_id" TEXT NOT NULL,
    "user_id" TEXT NOT NULL,
    "role" "StoreEmployeeRole" NOT NULL,
    "can_create_orders" BOOLEAN NOT NULL DEFAULT false,
    "can_update_orders" BOOLEAN NOT NULL DEFAULT false,
    "can_create_products" BOOLEAN NOT NULL DEFAULT false,
    "can_update_products" BOOLEAN NOT NULL DEFAULT false,
    "can_manage_stock" BOOLEAN NOT NULL DEFAULT false,
    "can_process_refunds" BOOLEAN NOT NULL DEFAULT false,
    "can_view_reports" BOOLEAN NOT NULL DEFAULT false,
    "can_manage_employees" BOOLEAN NOT NULL DEFAULT false,
    "can_manage_branches" BOOLEAN NOT NULL DEFAULT false,
    "can_manage_store" BOOLEAN NOT NULL DEFAULT false,
    "is_active" BOOLEAN NOT NULL DEFAULT true,
    "position" TEXT,
    "department" TEXT,
    "salary" DOUBLE PRECISION,
    "hired_at" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "fired_at" TIMESTAMP(3),
    "notes" TEXT,
    "created_at" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updated_at" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "store_employees_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "store_invitations" (
    "id" TEXT NOT NULL,
    "store_id" TEXT NOT NULL,
    "invited_by_user_id" TEXT NOT NULL,
    "email" TEXT NOT NULL,
    "role" "StoreEmployeeRole" NOT NULL,
    "token" TEXT NOT NULL,
    "status" "StoreInvitationStatus" NOT NULL DEFAULT 'PENDING',
    "expires_at" TIMESTAMP(3) NOT NULL,
    "accepted_at" TIMESTAMP(3),
    "created_at" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updated_at" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "store_invitations_pkey" PRIMARY KEY ("id")
);

-- CreateIndex
CREATE INDEX "store_employees_store_id_idx" ON "store_employees"("store_id");

-- CreateIndex
CREATE INDEX "store_employees_user_id_idx" ON "store_employees"("user_id");

-- CreateIndex
CREATE UNIQUE INDEX "store_employees_store_id_user_id_key" ON "store_employees"("store_id", "user_id");

-- CreateIndex
CREATE UNIQUE INDEX "store_invitations_token_key" ON "store_invitations"("token");

-- CreateIndex
CREATE INDEX "store_invitations_token_idx" ON "store_invitations"("token");

-- CreateIndex
CREATE INDEX "store_invitations_store_id_idx" ON "store_invitations"("store_id");

-- CreateIndex
CREATE INDEX "store_invitations_email_idx" ON "store_invitations"("email");

-- AddForeignKey
ALTER TABLE "store_employees" ADD CONSTRAINT "store_employees_store_id_fkey" FOREIGN KEY ("store_id") REFERENCES "stores"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "store_employees" ADD CONSTRAINT "store_employees_user_id_fkey" FOREIGN KEY ("user_id") REFERENCES "users"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "store_invitations" ADD CONSTRAINT "store_invitations_store_id_fkey" FOREIGN KEY ("store_id") REFERENCES "stores"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "store_invitations" ADD CONSTRAINT "store_invitations_invited_by_user_id_fkey" FOREIGN KEY ("invited_by_user_id") REFERENCES "users"("id") ON DELETE CASCADE ON UPDATE CASCADE;
