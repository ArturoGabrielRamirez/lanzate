import {
  DAY_IN_MS,
  HOUR_IN_MS,
  MAX_WITHDRAWAL_REQUESTS_PER_EMAIL_PER_DAY,
  MAX_WITHDRAWAL_REQUESTS_PER_IP_PER_HOUR,
  WITHDRAWAL_CODE_MAX_ATTEMPTS,
  WITHDRAWAL_ORDER_SEARCH_DAYS,
} from '@/features/withdrawal-requests/constants/withdrawal-request.constants'
import { WITHDRAWAL_REQUEST_ERROR_MESSAGES } from '@/features/withdrawal-requests/constants/withdrawal-request.messages'
import { countWithdrawalRequestsByEmailData, countWithdrawalRequestsByIpData } from '@/features/withdrawal-requests/data/count-recent-withdrawal-requests.data'
import { createWithdrawalRequestData } from '@/features/withdrawal-requests/data/create-withdrawal-request.data'
import { findOnlineOrderByEmailForWithdrawalData } from '@/features/withdrawal-requests/data/find-online-order-by-email-for-withdrawal.data'
import { findOpenWithdrawalForOrderData } from '@/features/withdrawal-requests/data/find-open-withdrawal-for-order.data'
import { findOrderForWithdrawalData } from '@/features/withdrawal-requests/data/find-order-for-withdrawal.data'
import { findWithdrawalStoreData } from '@/features/withdrawal-requests/data/find-withdrawal-store.data'
import type {
  CreateWithdrawalRequestResult,
  CreateWithdrawalRequestServiceInput,
} from '@/features/withdrawal-requests/types/withdrawal-request.types'
import { generateWithdrawalCode } from '@/features/withdrawal-requests/utils/generate-withdrawal-code'
import { isOrderEmailMatch } from '@/features/withdrawal-requests/utils/is-order-email-match'
import { isWithdrawalLate } from '@/features/withdrawal-requests/utils/is-withdrawal-late'

/**
 * Registers a right-of-withdrawal request (Disposición 954/2025). Public: no
 * account. It never rejects a request for being late or for an unknown order;
 * it only flags `isLate`, and the store decides.
 *
 * 1. The store must exist.
 * 2. Soft limits per IP (hash) and per email, against fake requests.
 * 3. The order is linked: the number the buyer typed, or else their only online
 *    order of the last WITHDRAWAL_ORDER_SEARCH_DAYS days by email (in-person POS
 *    sales are out: the right is for distance sales). If the same buyer already
 *    has an open request for it, they get that code back. A different email
 *    never gets someone else's code.
 * 4. A fresh code is generated, retried if it collides.
 */
export async function createWithdrawalRequestService(
  input: CreateWithdrawalRequestServiceInput,
  now = new Date()
): Promise<CreateWithdrawalRequestResult> {
  const store = await findWithdrawalStoreData(input.subdomain)
  if (!store) throw new Error(WITHDRAWAL_REQUEST_ERROR_MESSAGES.STORE_NOT_FOUND)

  const customerEmail = input.customerEmail.trim().toLowerCase()

  if (input.clientIpHash) {
    const fromIp = await countWithdrawalRequestsByIpData(store.id, input.clientIpHash, new Date(now.getTime() - HOUR_IN_MS))
    if (fromIp >= MAX_WITHDRAWAL_REQUESTS_PER_IP_PER_HOUR) throw new Error(WITHDRAWAL_REQUEST_ERROR_MESSAGES.TOO_MANY_REQUESTS_FROM_IP)
  }
  const fromEmail = await countWithdrawalRequestsByEmailData(store.id, customerEmail, new Date(now.getTime() - DAY_IN_MS))
  if (fromEmail >= MAX_WITHDRAWAL_REQUESTS_PER_EMAIL_PER_DAY) throw new Error(WITHDRAWAL_REQUEST_ERROR_MESSAGES.TOO_MANY_REQUESTS_FROM_EMAIL)

  const orderReference = input.orderReference?.trim() || null
  const orderByReference = orderReference ? await findOrderForWithdrawalData(store.id, orderReference) : null
  // No number, or it matched nothing: look for this buyer's online order by email. It is linked only when
  // there is exactly one, never guessed among several; the store sees the rest by the email.
  const order =
    orderByReference ??
    (await findOnlineOrderByEmailForWithdrawalData(store.id, customerEmail, new Date(now.getTime() - WITHDRAWAL_ORDER_SEARCH_DAYS * DAY_IN_MS)))

  const base = {
    storeId: store.id,
    storeName: store.name,
    storeSubdomain: store.subdomain,
    customerName: input.customerName.trim(),
    customerEmail,
  }

  if (order) {
    const open = await findOpenWithdrawalForOrderData(order.id, customerEmail)
    if (open) return { ...base, requestId: open.id, code: open.code, isLate: open.isLate, replayed: true, verified: false, orderNumber: order.saleNumber }
  }

  const isLate = isWithdrawalLate(order?.referenceDate ?? null, now)
  // Verified: an order was found, it was paid (there is something to give back) and it carries the buyer's email
  const verified = Boolean(order) && order?.paymentStatus !== 'UNPAID' && isOrderEmailMatch(order?.customerEmail ?? null, customerEmail)

  for (let attempt = 0; attempt < WITHDRAWAL_CODE_MAX_ATTEMPTS; attempt++) {
    const code = generateWithdrawalCode()
    const created = await createWithdrawalRequestData({
      code,
      storeId: store.id,
      orderId: order?.id ?? null,
      customerName: base.customerName,
      customerEmail,
      orderReference,
      comment: input.comment?.trim() || null,
      isLate,
      clientIpHash: input.clientIpHash ?? null,
    })
    if (created) return { ...base, requestId: created.id, code, isLate, replayed: false, verified, orderNumber: order?.saleNumber ?? null }
  }

  throw new Error(WITHDRAWAL_REQUEST_ERROR_MESSAGES.CODE_GENERATION_FAILED)
}
