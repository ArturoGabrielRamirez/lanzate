import { Prisma } from '@prisma/client';

import type { PrismaTransactionClient } from '@/features/global/types';

/**
 * Lock Branches For Stock Data
 *
 * THE LOCK ORDER FOR EVERYTHING THAT WRITES STOCK
 * (agent-os/audits/sales-bajo-stock-lock-order.md):
 *
 *   branch (FOR KEY SHARE, several in id order)
 *     → product (if the path locks it)
 *     → variant(s)
 *     → stock rows (variant_inventory FOR UPDATE, in (variant_id, branch_id) order)
 *     → lots, movements, the rest
 *
 * Why the branch goes first: transferring stock between branches
 * (transfer-inventory.data.ts) and closing a branch (delete-branch.service.ts,
 * transfer-main-and-delete-branch.service.ts) lock the branch FOR UPDATE and
 * then the stock rows. Anything that locked a stock row first and only then
 * touched the branch — inserting a movement or a lot, whose foreign key takes
 * the branch FOR KEY SHARE — could wait on them while they waited on it
 * (deadlock). Taking the branch here, before anything else, makes those paths
 * wait for a transfer or a close up front, holding nothing.
 *
 * FOR KEY SHARE, not FOR SHARE: it only conflicts with FOR UPDATE, which only
 * transferring and closing take. Stock operations never wait on each other
 * here, nor on a branch being edited or made the main one (those take FOR NO
 * KEY UPDATE) — with FOR SHARE, "Cambiar sucursal principal" (store FOR
 * UPDATE → branch update) against a lot insert (store FOR KEY SHARE through
 * its FK) would become a new cycle. And while it is held a close can't start,
 * so a lot can't change branch until this transaction ends.
 *
 * A new sale (createOrderTransaction) takes its branch — and, for a POS
 * pickup at another branch, both, sorted by id — with the same FOR KEY SHARE
 * at its start, in its own query that also reads the branch's fields
 * (sales-bajo-sale-branch-locks.md).
 *
 * Locks taken BEFORE the branch are only safe in FOR KEY SHARE mode on rows no
 * branch-FOR-UPDATE holder locks FOR UPDATE (the restock's variant lock, an
 * order row): neither transferring nor closing waits on those.
 *
 * Re-taking a lock the transaction already holds doesn't wait, so a path can
 * call this more than once (createBatchService, then lockBatchStockRowData).
 *
 * Cash registers (agent-os/specs/2026-11-10-cajas/spec.md §4.0) have their
 * OWN lock order, documented in `features/cash-registers/data/cash-locks.data.ts`,
 * which reuses `lockOpenBranchForStockData` below for the branch step.
 */
export async function lockBranchesForStockData(
  tx: PrismaTransactionClient,
  branchIds: string[],
): Promise<void> {
  const ids = [...new Set(branchIds)].sort();
  if (ids.length === 0) return;

  await tx.$queryRaw(Prisma.sql`
    SELECT id FROM branches WHERE id IN (${Prisma.join(ids)}) ORDER BY id FOR KEY SHARE
  `);
}

/**
 * Same lock on one branch, and whether it is still open. For a stock writer
 * that checked the branch outside its transaction (loading a lot, "Ajustar
 * stock"): a close that committed between that read and this lock left it
 * archived, and the units would land where nobody sees or sells them. Read
 * under the lock, so once this says open, no close can start until the
 * transaction ends (sales-bajo-sale-branch-locks.md).
 */
export async function lockOpenBranchForStockData(
  tx: PrismaTransactionClient,
  branchId: string,
): Promise<boolean> {
  const rows = await tx.$queryRaw<{ deleted_at: Date | null }[]>(Prisma.sql`
    SELECT deleted_at FROM branches WHERE id = ${branchId} FOR KEY SHARE
  `);
  return rows.length > 0 && rows[0].deleted_at === null;
}

/**
 * Same lock, on every branch of a store (sorted by id), and the ones still
 * open — read under the lock, in the same query. For a path that creates
 * opening stock in a branch it picks itself inside its transaction (create a
 * product with initial stock or an initial lote, duplicate one, Lanzatito):
 * a plain read of the open branches could see one a close was about to
 * archive, and the stock would land in it. Once this returns, no close of
 * any of these branches can start until the transaction ends
 * (sales-bajo-sale-branch-locks.md, "Stock inicial").
 */
export async function lockOpenStoreBranchesForStockData(
  tx: PrismaTransactionClient,
  storeId: string,
): Promise<{ id: string; isMain: boolean; createdAt: Date }[]> {
  const rows = await tx.$queryRaw<{ id: string; is_main: boolean; created_at: Date; deleted_at: Date | null }[]>(Prisma.sql`
    SELECT id, is_main, created_at, deleted_at FROM branches WHERE store_id = ${storeId} ORDER BY id FOR KEY SHARE
  `);
  return rows
    .filter((row) => row.deleted_at === null)
    .map((row) => ({ id: row.id, isMain: row.is_main, createdAt: row.created_at }));
}

/**
 * Same lock, on every branch of the store a product or a variant belongs to.
 * For archiving a variant and deleting a product (and the edit form, which
 * archives variants and clears stock rows): they touch the variant's stock in
 * every branch, and a branch-list read before the variant lock could miss a
 * row created right after it. Branches are few per store.
 */
export async function lockStoreBranchesForStockData(
  tx: PrismaTransactionClient,
  owner: { productId: string } | { variantId: string },
): Promise<void> {
  const storeId = 'productId' in owner
    ? Prisma.sql`(SELECT p.store_id FROM products p WHERE p.id = ${owner.productId})`
    : Prisma.sql`(SELECT p.store_id FROM product_variants v JOIN products p ON p.id = v.product_id WHERE v.id = ${owner.variantId})`;

  await tx.$queryRaw(Prisma.sql`
    SELECT b.id FROM branches b WHERE b.store_id = ${storeId} ORDER BY b.id FOR KEY SHARE OF b
  `);
}
