-- ============================================================
-- Migration: add_user_public_profile
--
-- Adds public profile fields to User, creates the UserFollow
-- and ProductLike models, and enforces username uniqueness.
--
-- SAFETY: De-duplicates existing usernames BEFORE adding the
-- @unique constraint so no existing user data is lost.
-- ============================================================

-- Step 1: De-duplicate existing usernames before adding the @unique constraint.
-- For each set of duplicate usernames, the oldest record (min created_at) keeps
-- its username unchanged. All newer duplicates receive a numeric suffix (_2, _3, ...).
WITH duplicate_ranked AS (
  SELECT id, username,
    ROW_NUMBER() OVER (PARTITION BY username ORDER BY created_at ASC) AS rn
  FROM users
)
UPDATE users u
SET username = u.username || '_' || dr.rn
FROM duplicate_ranked dr
WHERE u.id = dr.id AND dr.rn > 1;

-- Step 2: Add @unique constraint to username
-- CreateIndex
CREATE UNIQUE INDEX "users_username_key" ON "users"("username");

-- Step 3: Create FollowStatus enum
CREATE TYPE "FollowStatus" AS ENUM ('PENDING', 'ACCEPTED', 'REJECTED');

-- Step 4: Add new public profile columns to users table
-- AlterTable
ALTER TABLE "users"
ADD COLUMN "display_name" TEXT,
ADD COLUMN "profile_bio" TEXT,
ADD COLUMN "location" TEXT,
ADD COLUMN "profile_is_public" BOOLEAN NOT NULL DEFAULT true,
ADD COLUMN "show_activity" BOOLEAN NOT NULL DEFAULT true,
ADD COLUMN "show_location" BOOLEAN NOT NULL DEFAULT true,
ADD COLUMN "show_liked_products" BOOLEAN NOT NULL DEFAULT true,
ADD COLUMN "show_comments" BOOLEAN NOT NULL DEFAULT true;

-- Step 5: Create user_follows table
-- CreateTable
CREATE TABLE "user_follows" (
    "id" TEXT NOT NULL,
    "follower_id" TEXT NOT NULL,
    "following_id" TEXT NOT NULL,
    "status" "FollowStatus" NOT NULL DEFAULT 'ACCEPTED',
    "created_at" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updated_at" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "user_follows_pkey" PRIMARY KEY ("id")
);

-- Step 6: Create product_likes table
-- CreateTable
CREATE TABLE "product_likes" (
    "id" TEXT NOT NULL,
    "user_id" TEXT NOT NULL,
    "product_id" TEXT NOT NULL,
    "created_at" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "product_likes_pkey" PRIMARY KEY ("id")
);

-- Step 7: Create unique constraints
-- CreateIndex
CREATE UNIQUE INDEX "user_follows_follower_id_following_id_key" ON "user_follows"("follower_id", "following_id");

-- CreateIndex
CREATE UNIQUE INDEX "product_likes_user_id_product_id_key" ON "product_likes"("user_id", "product_id");

-- Step 8: Create indexes for query performance
-- CreateIndex
CREATE INDEX "user_follows_follower_id_idx" ON "user_follows"("follower_id");

-- CreateIndex
CREATE INDEX "user_follows_following_id_idx" ON "user_follows"("following_id");

-- CreateIndex
CREATE INDEX "user_follows_status_idx" ON "user_follows"("status");

-- CreateIndex
CREATE INDEX "product_likes_user_id_idx" ON "product_likes"("user_id");

-- CreateIndex
CREATE INDEX "product_likes_product_id_idx" ON "product_likes"("product_id");

-- Step 9: Add foreign key constraints
-- AddForeignKey
ALTER TABLE "user_follows" ADD CONSTRAINT "user_follows_follower_id_fkey" FOREIGN KEY ("follower_id") REFERENCES "users"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "user_follows" ADD CONSTRAINT "user_follows_following_id_fkey" FOREIGN KEY ("following_id") REFERENCES "users"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "product_likes" ADD CONSTRAINT "product_likes_user_id_fkey" FOREIGN KEY ("user_id") REFERENCES "users"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "product_likes" ADD CONSTRAINT "product_likes_product_id_fkey" FOREIGN KEY ("product_id") REFERENCES "products"("id") ON DELETE CASCADE ON UPDATE CASCADE;
