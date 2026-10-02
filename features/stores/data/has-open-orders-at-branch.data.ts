import { prisma } from '@/lib/prisma';

import type { Prisma } from '@prisma/client';

/**
 * Has Open Orders At Branch Data
 *
 * True when the branch has any order still in progress (QUOTE or OPEN).
 * Used to block archiving a branch while it has in-flight orders — their
 * InventoryReservation rows would otherwise reference VariantInventory rows
 * that get deleted/moved by the stock resolution step, breaking payment
 * completion for those orders later.
 *
 * Checks BOTH `Order.branchId` and `OrderFulfillment.branchId` — they can
 * differ for a PICKUP order with an explicit `pickupBranchId` distinct from
 * where the sale itself was registered (see create-order-fulfillments.data.ts).
 * Stock gets deducted/reserved at `Order.branchId`, but the pending pickup
 * lives at `OrderFulfillment.branchId`. Checking only `Order.branchId` (as
 * this used to) let you archive the branch a customer still had to walk
 * into to pick up an already-paid order, since that branch's own order
 * count never reflected it — see docs/account-store-branch-lifecycle.md §3.2.
 */
export async function hasOpenOrdersAtBranchData(
    branchId: string,
    tx?: Prisma.TransactionClient
): Promise<boolean> {
    const client = tx ?? prisma;
    const count = await client.order.count({
        where: {
            lifecycleStatus: { in: ['QUOTE', 'OPEN'] },
            OR: [
                { branchId },
                { fulfillments: { some: { branchId } } },
            ],
        },
    });
    return count > 0;
}
