
import type { PrismaTransactionClient } from '@/features/global/types'
import { ORDER_ERROR_MESSAGES } from '@/features/sales/constants/messages'
import type { RefundReturnBranchOptions } from '@/features/sales/types/order-management.types'
import { PosOrderError } from '@/features/sales/utils/pos-order-error'

import type { PrismaClient } from '@prisma/client'

type Db = PrismaTransactionClient | PrismaClient

/** Archived branches the sale took stock from — a refund can't put units back there (M12). */
async function archivedDeductionBranches(db: Db, orderId: string) {
  const movements = await db.inventoryMovement.findMany({
    where: { orderId, type: 'SALE_DEDUCT', branch: { deletedAt: { not: null } } },
    select: { branch: { select: { id: true, stockMovedToBranchId: true } } },
  })
  return [...new Map(movements.map((m) => [m.branch.id, m.branch])).values()]
}

/**
 * Get Refund Return Branch Options Data (bloque 5, M12)
 *
 * What the refund dialog needs when the sale's stock came from a branch that
 * is archived now: the live branches to choose from and the one to suggest —
 * where that branch's stock went when it was closed, or the main branch.
 */
export async function getRefundReturnBranchOptionsData(db: Db, orderId: string, storeId: string): Promise<RefundReturnBranchOptions> {
  const archived = await archivedDeductionBranches(db, orderId)
  if (archived.length === 0) return { required: false, suggestedBranchId: null, branches: [] }

  const branches = await db.branch.findMany({
    where: { storeId, deletedAt: null },
    select: { id: true, name: true, isMain: true },
    orderBy: [{ isMain: 'desc' }, { name: 'asc' }],
  })
  const liveIds = new Set(branches.map((b) => b.id))
  const movedTo = archived.map((b) => b.stockMovedToBranchId).find((id): id is string => !!id && liveIds.has(id))
  return {
    required: true,
    suggestedBranchId: movedTo ?? branches.find((b) => b.isMain)?.id ?? branches[0]?.id ?? null,
    branches: branches.map(({ id, name }) => ({ id, name })),
  }
}

/**
 * Assert Refund Return Branch Data (bloque 5, M12)
 *
 * Before a refund puts units back: when the sale's branch is archived, a
 * return branch is required; when one is given, it must be a live branch of
 * the store. Runs before Mercado Pago is asked for the money, so a missing
 * branch never leaves a refund half done.
 */
export async function assertRefundReturnBranchData(
  db: Db,
  input: { orderId: string; storeId: string; returnBranchId?: string | null; returnToStock: boolean },
): Promise<void> {
  if (!input.returnToStock) return
  if (input.returnBranchId) {
    const branch = await db.branch.findFirst({ where: { id: input.returnBranchId, storeId: input.storeId, deletedAt: null }, select: { id: true } })
    if (!branch) throw new PosOrderError(ORDER_ERROR_MESSAGES.RETURN_BRANCH_INVALID)
    return
  }
  if ((await archivedDeductionBranches(db, input.orderId)).length > 0) {
    throw new PosOrderError(ORDER_ERROR_MESSAGES.RETURN_BRANCH_REQUIRED)
  }
}
