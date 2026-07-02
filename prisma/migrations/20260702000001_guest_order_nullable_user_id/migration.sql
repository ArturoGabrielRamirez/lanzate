-- Make order.user_id nullable to support guest checkout orders.
-- Guest orders (from /s/[subdomain]/checkout) have no authenticated user,
-- so userId becomes null. The FK constraint is changed to SET NULL so that
-- if a user account is deleted, their past orders are preserved as guest-like.

-- AlterTable
ALTER TABLE "orders" ALTER COLUMN "user_id" DROP NOT NULL;
