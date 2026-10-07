-- Enforces "no two active branches of the same store share a name" at the
-- database level — application code (createBranchService/updateBranchService)
-- already checks this, but as a defense-in-depth backstop, same reasoning as
-- the one-main-per-store index (docs/branch-create.md #64, #70). Normalized
-- with LOWER(TRIM(...)) so "Sucursal Centro" and "sucursal centro " collide
-- the same way the application-level check treats them. Scoped to
-- deleted_at IS NULL so an archived branch's name can be reused by a new one.
CREATE UNIQUE INDEX "branches_unique_name_per_store_idx" ON "branches"("store_id", LOWER(TRIM("name"))) WHERE "deleted_at" IS NULL;
