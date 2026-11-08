'use server'

import { redirect } from 'next/navigation'
import { getLocale } from 'next-intl/server'

import { requireAuth } from '@/features/auth/utils/require-auth'
import { safeAuthRedirectValue, withQueryParam } from '@/features/auth/utils/resolve-auth-redirect'
import { OrdersClaimedEmail } from '@/features/global/components/email-templates/OrdersClaimedEmail'
import { sendEmail } from '@/features/global/services/email.service'
import type { ServerResponse } from '@/features/global/types'
import { actionWrapper } from '@/features/global/utils/action-wrapper'
import { formatSuccess } from '@/features/global/utils/format-response'
import { claimAnonymousOrdersByEmailData } from '@/features/storefront/orders/data/claim-anonymous-orders-by-email.data'

/**
 * Claim Anonymous Orders Action
 *
 * Associates all anonymous orders (userId IS NULL) that share the
 * authenticated user's email with the user's database record.
 *
 * Flow:
 * 1. Require a valid auth session via requireAuth
 * 2. Run a single updateMany to atomically claim all matching orders
 * 3. Fire-and-forget: send a confirmation email with the order count
 * 4. Redirect to /profile/my-orders?claimed=N (the global cross-store My Orders page)
 *
 * This action runs ONLY for authenticated users. The atomic updateMany
 * guarantees all matching orders are claimed in a single DB round-trip.
 */
export async function claimAnonymousOrdersAction(redirectTo?: string): Promise<ServerResponse<{ count: number }>> {
  return actionWrapper(async () => {
    const { authUser, dbUser } = await requireAuth()

    const count = await claimAnonymousOrdersByEmailData(authUser.email ?? '', dbUser.id)

    // Fire-and-forget: never block the redirect on email delivery
    if (authUser.email) {
      sendEmail({
        to: authUser.email,
        subject: `Tus pedidos fueron vinculados a tu cuenta`,
        react: OrdersClaimedEmail({ email: authUser.email, orderCount: count }),
      }).catch((e) => console.error('[claimAnonymousOrdersAction] Email send error:', e))
    }

    const locale = await getLocale()
    // Back to where the buyer was headed (a store, maybe on its own subdomain:
    // resolveAuthRedirect), or to their orders in the panel
    const safeBasePath = safeAuthRedirectValue(redirectTo) ?? `/${locale}/profile/my-orders`
    redirect(withQueryParam(safeBasePath, 'claimed', String(count)))

    // redirect() throws and is re-thrown by actionWrapper — the return below
    // is unreachable but satisfies the TypeScript return type.
    return formatSuccess('success.orders.claimed', { count })
  })
}
