import { Suspense } from 'react'

import { Container } from '@/features/global/components/container'
import type { PrivateLayoutProps } from '@/features/layout/types'
import { ProfileHeaderBar, ProfileHeaderSkeleton, ProfileAdminSidebar, ProfileBottomNavRegistrar } from '@/features/profile/components'
import { ProfilePageHeader } from '@/features/profile/components/profile-page-header'
import { ProfileKeyboardShortcutsProvider } from '@/features/profile/components/profile-keyboard-shortcuts-provider'

/**
 * Profile Layout
 *
 * Wraps all profile sub-routes with the profile banner at the top
 * and a persistent two-column layout below:
 * - Left: ProfileAdminSidebar (GooeySidebar, always visible)
 * - Right: page content (children)
 */
export default function ProfileLayout({ children }: PrivateLayoutProps) {
  return (
    <>
      <ProfileKeyboardShortcutsProvider />
      <ProfileBottomNavRegistrar />
      <Suspense fallback={<ProfileHeaderSkeleton />}>
        <ProfileHeaderBar />
      </Suspense>
      <Container as="section" innerClassName="min-h-0 flex-1 gap-4 py-2 lg:py-6 grid grid-cols-1 lg:grid-cols-[1fr_4fr]" className='grow flex'>
        <ProfileAdminSidebar />
        <div className="min-w-0 flex-1 flex flex-col">
          <ProfilePageHeader />
          {children}
        </div>
      </Container>
    </>
  )
}
