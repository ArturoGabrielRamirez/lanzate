import { createOrderTransaction } from '@/features/sales/services/create-order-transaction.service'
import { withOrderReplayGuard } from '@/features/sales/utils/with-order-replay-guard'
import { GUEST_ORDER_ERROR_MESSAGES } from '@/features/storefront/orders/constants/guest-order.messages'
import { getStorefrontOrderResultData } from '@/features/storefront/orders/data/get-storefront-order-result.data'
import { checkStorefrontOrderLimitsService } from '@/features/storefront/orders/services/check-storefront-order-limits.service'
import type {
  CreateStorefrontOrderInput,
  CreateStorefrontOrderOptions,
  CreateStorefrontOrderResult,
} from '@/features/storefront/orders/types/create-storefront-order.types'
import { mapStorefrontOrderInput } from '@/features/storefront/orders/utils/map-storefront-order-input'
import { isGuestCheckoutAllowedData } from '@/features/stores/data/is-guest-checkout-allowed.data'
import { isStoreOwnerPendingDeletionData } from '@/features/stores/data/is-store-owner-pending-deletion.data'
import { isStorefrontEnabledData } from '@/features/stores/data/is-storefront-enabled.data'
import { prisma } from '@/lib/prisma'

/**
 * Create Storefront Order Service
 *
 * Storefront entry point to the single sale transaction (createOrderTransaction,
 * point 12): an online order is a RESERVED sale without payments — stock is
 * reserved, never deducted, until it gets paid (MercadoPago webhook or in person).
 * Pricing, branch rules (lock, pickup/delivery support), the real product of
 * each variant and the reservation are the same code the POS runs.
 *
 * Around the transaction:
 * - idempotency by clientReferenceId, also when two submits race each other
 *   (withOrderReplayGuard returns the order that won);
 * - new orders are refused while the online store is turned off or its owner
 *   asked to delete the account, and guest orders while the store asks for an
 *   account to buy (allowGuestCheckout off).
 *
 * Accepts null userId for guest (unauthenticated) checkout flows.
 */
export async function createStorefrontOrderService(
  userId: string | null,
  input: CreateStorefrontOrderInput,
  options: CreateStorefrontOrderOptions = {},
): Promise<CreateStorefrontOrderResult> {
  const { storeId, clientReferenceId } = input
  const findExisting = clientReferenceId ? () => getStorefrontOrderResultData(storeId, clientReferenceId) : null

  // Idempotency: if the client retries with the same clientReferenceId, return
  // the previously created order instead of creating a duplicate.
  if (findExisting) {
    const existing = await findExisting()
    if (existing) return existing
  }

  // storefrontEnabled=false hides the public page, but that only gates
  // rendering — this is the actual guard for the Server Actions (point 12).
  if (!(await isStorefrontEnabledData(storeId))) {
    throw new Error(GUEST_ORDER_ERROR_MESSAGES.STOREFRONT_CLOSED)
  }

  // The store can ask for an account to buy (allowGuestCheckout off): a guest
  // order is refused here, whatever the screen showed. A retry of a guest
  // order placed before it was turned off already returned above.
  if (userId === null && !(await isGuestCheckoutAllowedData(storeId))) {
    throw new Error(GUEST_ORDER_ERROR_MESSAGES.GUEST_CHECKOUT_DISABLED)
  }

  // Freezes NEW online orders (authenticated buyer or guest) the moment the
  // store owner requests account deletion. No actorUserId passed: a buyer's own
  // deletion status has nothing to do with whether this STORE's owner is
  // winding down (docs/account-store-branch-lifecycle.md §7, #34).
  if (await isStoreOwnerPendingDeletionData(storeId)) {
    throw new Error(GUEST_ORDER_ERROR_MESSAGES.STORE_PENDING_DELETION)
  }

  // Against fake orders that empty the store (block 3): a retry with the same
  // clientReferenceId already returned above, so it never counts against itself
  const clientIpHash = options.clientIpHash ?? null
  await checkStorefrontOrderLimitsService({ storeId, userId, customerEmail: input.customerEmail, clientIpHash })

  const orderInput = mapStorefrontOrderInput(input)

  const created = await withOrderReplayGuard({
    run: async () => {
      const result = await createOrderTransaction({ channel: 'STOREFRONT', actorUserId: userId, orderInput })
      return {
        orderId: result.orderId,
        saleNumber: result.saleNumber,
        total: result.total,
        createdAt: result.createdAt,
        lifecycleStatus: result.lifecycleStatus,
        paymentStatus: result.paymentStatus,
        replayed: result.replayed,
      }
    },
    findExisting,
  })

  // A submit that lost the race got the winner's order back: that one keeps its own IP
  if (clientIpHash && !created.replayed) await prisma.order.update({ where: { id: created.orderId }, data: { clientIpHash } })
  return created
}
