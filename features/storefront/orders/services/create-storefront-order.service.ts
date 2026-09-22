'use server'

import { Prisma } from '@prisma/client'

import { sleep } from '@/features/global/utils/sleep'
import { createStorefrontOrderData } from '@/features/storefront/orders/data/create-storefront-order.data'
import { getStorefrontOrderResultData } from '@/features/storefront/orders/data/get-storefront-order-result.data'
import type {
  CreateStorefrontOrderInput,
  CreateStorefrontOrderResult,
} from '@/features/storefront/orders/types/create-storefront-order.types'
import { getCheckoutSettingsData } from '@/features/stores/data/get-checkout-settings.data'

const MAX_RETRIES = 5

/**
 * Create Storefront Order Service
 *
 * Wraps the data layer with idempotency (via clientReferenceId) and retry logic
 * to handle saleNumber unique constraint collisions under concurrent load.
 *
 * Fetches store-level checkout settings (shippingFlatRate, shippingFreeAbove) here
 * so the data layer receives all values via input — keeping the layering clean:
 * action → service → data → Prisma.
 *
 * Accepts null userId for guest (unauthenticated) checkout flows.
 * The authenticated POS flow (createStorefrontOrderAction) still passes dbUser.id.
 */
export async function createStorefrontOrderService(
  userId: string | null,
  input: CreateStorefrontOrderInput
): Promise<CreateStorefrontOrderResult> {
  // Idempotency: if the client retries with the same clientReferenceId, return
  // the previously created order instead of creating a duplicate.
  if (input.clientReferenceId) {
    const existing = await getStorefrontOrderResultData(input.storeId, input.clientReferenceId)
    if (existing) return existing
  }

  // Fetch store-level shipping settings once before the retry loop to avoid
  // redundant DB round-trips on collision retries.
  const checkoutSettings = await getCheckoutSettingsData(input.storeId)

  for (let attempt = 1; attempt <= MAX_RETRIES; attempt++) {
    try {
      return await createStorefrontOrderData({
        userId,
        input,
        storeShippingFlatRate: checkoutSettings.shippingFlatRate,
        storeShippingFreeAbove: checkoutSettings.shippingFreeAbove,
      })
    } catch (error) {
      if (
        error instanceof Prisma.PrismaClientKnownRequestError &&
        error.code === 'P2002' &&
        attempt < MAX_RETRIES
      ) {
        // saleNumber unique constraint collision — retry with backoff
        await sleep(25 * attempt)
        continue
      }
      throw error
    }
  }

  throw new Error('Failed to create storefront order after retries')
}
