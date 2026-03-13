import { redirect } from 'next/navigation'

import { AccessManagerProvider } from '@/features/access/components'
import { ROLE_PERMISSION_MAP } from '@/features/access/constants'
import type { UserSession } from '@/features/access/types/access'
import { requireAuth } from '@/features/auth/utils'
import { TooltipProvider } from '@/features/shadcn/components/ui/tooltip'
import { DEFAULT_ACCOUNT_TYPE } from '@/features/subscriptions/config'
import { getUserSubscriptionData } from '@/features/subscriptions/data'

/**
 * POS Layout
 *
 * Minimal layout for POS routes — no app header, no bottom nav.
 * The POS manages its own chrome entirely.
 */
export default async function PosLayout({ children }: { children: React.ReactNode }) {
  let authUser
  let dbUser

  try {
    const result = await requireAuth()
    authUser = result.authUser
    dbUser = result.dbUser
  } catch {
    redirect('/login')
  }

  if (!authUser || !dbUser) {
    redirect('/login')
  }

  const subscription = await getUserSubscriptionData(dbUser.id)
  const accountType = subscription?.accountType ?? DEFAULT_ACCOUNT_TYPE

  const userSession: UserSession = {
    id: dbUser.id,
    email: dbUser.email,
    roles: [accountType],
    permissions: [],
  }

  return (
    <AccessManagerProvider user={userSession} rolePermissionMap={ROLE_PERMISSION_MAP}>
      <TooltipProvider>
        {children}
      </TooltipProvider>
    </AccessManagerProvider>
  )
}
