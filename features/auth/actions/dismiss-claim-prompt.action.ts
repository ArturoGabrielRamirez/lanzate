'use server'

import { redirect } from 'next/navigation'
import { getLocale } from 'next-intl/server'

import { updateUserData } from '@/features/auth/data'
import { requireAuth } from '@/features/auth/utils/require-auth'
import { safeAuthRedirectValue } from '@/features/auth/utils/resolve-auth-redirect'
import type { ServerResponse } from '@/features/global/types'
import { actionWrapper } from '@/features/global/utils/action-wrapper'
import { formatSuccess } from '@/features/global/utils/format-response'

/**
 * Dismiss Claim Prompt Action
 *
 * Marks the current timestamp as `claimPromptDismissedAt` on the user,
 * so the "you have guest orders to claim" nudge (checked on every login
 * in handle-login.action.ts and app/auth/callback/route.ts) stops
 * re-triggering for orders that already existed at this point — orders
 * placed with this email AFTER the dismissal still trigger the nudge again.
 *
 * Called by the "No son mis pedidos" button on the claim page instead of
 * just navigating away, which used to leave nothing recorded and sent the
 * user right back to this same page on their next login.
 */
export async function dismissClaimPromptAction(redirectTo?: string): Promise<ServerResponse<null>> {
  return actionWrapper(async () => {
    const { dbUser } = await requireAuth()

    await updateUserData(dbUser.id, { claimPromptDismissedAt: new Date() })

    const locale = await getLocale()
    const safeRedirect = safeAuthRedirectValue(redirectTo) ?? `/${locale}/dashboard`
    redirect(safeRedirect)

    // redirect() throws and is re-thrown by actionWrapper — unreachable,
    // satisfies the TypeScript return type.
    return formatSuccess('success.auth.claimPromptDismissed', null)
  })
}
