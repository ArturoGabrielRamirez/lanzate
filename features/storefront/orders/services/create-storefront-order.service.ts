'use server'

import { Prisma } from '@prisma/client'

import { createStorefrontOrderData } from '@/features/storefront/orders/data/create-storefront-order.data'
import { getStorefrontOrderResultData } from '@/features/storefront/orders/data/get-storefront-order-result.data'
import type {
  CreateStorefrontOrderInput,
  CreateStorefrontOrderResult,
} from '@/features/storefront/orders/types/create-storefront-order.types'

const MAX_RETRIES = 5

function sleep(ms: number) {
  return new Promise((resolve) => setTimeout(resolve, ms))
}

/**
 * Create Storefront Order Service
 *
 * Wraps the data layer with idempotency (via clientReferenceId) and retry logic
 * to handle saleNumber unique constraint collisions under concurrent load.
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

  for (let attempt = 1; attempt <= MAX_RETRIES; attempt++) {
    try {
      return await createStorefrontOrderData({ userId, input })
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
