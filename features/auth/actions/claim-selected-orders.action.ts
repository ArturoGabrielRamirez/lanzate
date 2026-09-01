'use server'

import { redirect } from 'next/navigation'
import { getLocale } from 'next-intl/server'
import * as yup from 'yup'

import { requireAuth } from '@/features/auth/utils/require-auth'
import { OrdersClaimedEmail } from '@/features/global/components/email-templates/OrdersClaimedEmail'
import type { ServerResponse } from '@/features/global/types'
import { sendEmail } from '@/features/global/services/email.service'
import { actionWrapper } from '@/features/global/utils/action-wrapper'
import { formatSuccess } from '@/features/global/utils/format-response'
import { claimSelectedOrdersByIdsData } from '@/features/storefront/orders/data/claim-anonymous-orders-by-email.data'

const claimSelectedOrdersSchema = yup.object({
  orderIds: yup.array().of(yup.string().required()).min(1, 'errors.claim.orderIdsRequired').required(),
})

/**
 * Claim Selected Orders Action
 *
 * Associates a user-chosen subset of anonymous orders with the authenticated
 * user's account. Validates that each chosen ID genuinely belongs to the
 * caller's email and is still unclaimed — the data layer double-guard
 * (userId IS NULL AND customerEmail = email) prevents ID injection.
 *
 * Flow:
 * 1. Require a valid auth session via requireAuth
 * 2. Validate that orderIds is a non-empty array
 * 3. Run updateMany with the email + userId=null double-filter
 * 4. Fire-and-forget: send the same claim confirmation email
 * 5. Redirect to /my-orders?claimed=N with the actual count
 */
export async function claimSelectedOrdersAction(
  orderIds: string[]
): Promise<ServerResponse<{ count: number }>> {
  return actionWrapper(async () => {
    const { authUser, dbUser } = await requireAuth()

    const validated = await claimSelectedOrdersSchema.validate(
      { orderIds },
      { abortEarly: true }
    )

    const ids = validated.orderIds as string[]
    const count = await claimSelectedOrdersByIdsData(ids, authUser.email ?? '', dbUser.id)

    // Fire-and-forget: never block the redirect on email delivery
    if (authUser.email) {
      sendEmail({
        to: authUser.email,
        subject: `Tus pedidos fueron vinculados a tu cuenta`,
        react: OrdersClaimedEmail({ email: authUser.email, orderCount: count }),
      }).catch((e) => console.error('[claimSelectedOrdersAction] Email send error:', e))
    }

    const locale = await getLocale()
    redirect(`/${locale}/my-orders?claimed=${count}`)

    // redirect() throws and is re-thrown by actionWrapper — the return below
    // is unreachable but satisfies the TypeScript return type.
    return formatSuccess('success.orders.claimed', { count })
  })
}
