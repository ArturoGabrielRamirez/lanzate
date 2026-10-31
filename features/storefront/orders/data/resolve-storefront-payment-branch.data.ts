import type { PrismaTransactionClient } from '@/features/global/types'
import { prisma } from '@/lib/prisma'

import type { Prisma } from '@prisma/client'

/**
 * Which payment methods the storefront offers — shared by the checkout list
 * (getStorefrontPaymentMethodsData) and the server check of the buyer's choice
 * (findStorefrontPaymentMethodData), so the two can't disagree.
 *
 * - Enabled and "Mostrar en la tienda" (showInStorefront) only.
 * - Never cuenta corriente (ACCOUNT): online it would need a logged-in customer
 *   the store approved for credit, and that list doesn't exist yet
 *   (sales-full-audit-2026-10-28.md, M15).
 */
export const STOREFRONT_PAYMENT_METHOD_WHERE = {
  isEnabled: true,
  showInStorefront: true,
  method: { not: 'ACCOUNT' },
} satisfies Prisma.BranchPaymentMethodWhereInput

/**
 * The branch whose payment methods apply to an online order at `branchId`:
 * that branch itself, or the store's main branch when "Mismos medios de pago
 * para todas las sucursales" is on (perBranchPaymentMethods off) — the same
 * rule the POS follows (getPosOrderContextData). No settings row yet means
 * per-branch, the default. Falls back to `branchId` if there's no main branch.
 *
 * Reads without upserting (unlike getCheckoutSettingsData), so it is safe
 * inside the order transaction (M16). The alias snapshot of POS payments uses
 * it too (snapshotPaymentAliasData, M30).
 */
export async function resolveStorefrontPaymentBranchIdData(
  branchId: string,
  db: PrismaTransactionClient = prisma,
): Promise<string> {
  const branch = await db.branch.findUnique({
    where: { id: branchId },
    select: { storeId: true, store: { select: { checkoutSettings: { select: { perBranchPaymentMethods: true } } } } },
  })
  if (!branch || (branch.store.checkoutSettings?.perBranchPaymentMethods ?? true)) return branchId

  const main = await db.branch.findFirst({
    where: { storeId: branch.storeId, isMain: true, deletedAt: null },
    select: { id: true },
  })
  return main?.id ?? branchId
}
