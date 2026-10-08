-- Reconstructed migration: this was applied directly to the database
-- (outside of git-tracked migrations) sometime before 2026-09-30 18:55 UTC,
-- as part of the AI-assistant feature. Recreated here, matching the live
-- column exactly, so local migration history isn't missing an entry that
-- `_prisma_migrations` already records as applied.
ALTER TABLE "ai_conversations" ADD COLUMN "context_summary" TEXT;
