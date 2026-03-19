import { redirect } from 'next/navigation'

import { AccessManagerProvider } from '@/features/access/components'
import { ROLE_PERMISSION_MAP } from '@/features/access/constants'
import type { UserSession } from '@/features/access/types/access'
import { validateAuthStatus } from '@/features/auth/utils'
import { TooltipProvider } from '@/features/shadcn/components/ui/tooltip'
import { DEFAULT_ACCOUNT_TYPE } from '@/features/subscriptions/config'

import type { Metadata } from 'next'

export const metadata: Metadata = {
  robots: { index: false, follow: false },
}

/**
 * POS Layout
 *
 * Minimal layout for POS routes — no app header, no bottom nav.
 * The POS manages its own chrome entirely.
 *
 * Only performs a fast cookie-based session check (getSession).
 * Subscription data and full user details are deferred to each
 * component that needs them, so the POS shell renders instantly.
 */
export default async function PosLayout({ children }: { children: React.ReactNode }) {
  try {
    await validateAuthStatus()
  } catch {
    redirect('/login')
  }

  // Minimal session — subscription tier resolved lazily by each server action.
  const userSession: UserSession = {
    id: 'pending',
    email: '',
    roles: [DEFAULT_ACCOUNT_TYPE],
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
