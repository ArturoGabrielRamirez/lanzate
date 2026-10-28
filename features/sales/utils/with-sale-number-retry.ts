import { Prisma } from '@prisma/client'

import { sleep } from '@/features/global/utils/sleep'
import type { WithSaleNumberRetryOptions } from '@/features/sales/types/order-creation.types'

/**
 * With Sale Number Retry
 *
 * Shared by both channels' order services (point 12). The sale number is taken
 * outside the transaction, so two concurrent sales can collide on
 * @@unique([storeId, saleNumber]) — the loser retries with a short backoff.
 * The same P2002 also fires when the client submitted the same
 * clientReferenceId twice at once (double click, offline replay racing a
 * manual retry): then the order already exists and is returned instead.
 */
export async function withSaleNumberRetry<T>({ run, findExisting, maxRetries, failureMessage }: WithSaleNumberRetryOptions<T>): Promise<T> {
  for (let attempt = 1; attempt <= maxRetries; attempt++) {
    try {
      return await run()
    } catch (error) {
      if (!(error instanceof Prisma.PrismaClientKnownRequestError) || error.code !== 'P2002') throw error

      const existing = findExisting ? await findExisting() : null
      if (existing) return existing

      if (attempt === maxRetries) throw error
      await sleep(25 * attempt)
    }
  }

  throw new Error(failureMessage)
}
