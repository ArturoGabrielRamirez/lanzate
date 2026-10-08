-- Enforces "at most one main branch per store" at the database level —
-- application code already tries to maintain this (setMainBranchService,
-- createBranchService), but neither had a lock until this same change, so a
-- race between two concurrent promotions could leave two branches with
-- is_main = true for the same store (docs/branch-create.md #64). This index
-- makes that outcome impossible regardless of what application code does.
CREATE UNIQUE INDEX "branches_one_main_per_store_idx" ON "branches"("store_id") WHERE "is_main" = true;
