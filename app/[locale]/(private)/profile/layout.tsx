import { Suspense } from 'react'

import { ContainerInner } from '@/features/global/components/container'
import type { PrivateLayoutProps } from '@/features/layout/types'
import { ProfileHeaderBar, ProfileHeaderSkeleton, ProfileAdminSidebar } from '@/features/profile/components'
import { ProfilePageHeader } from '@/features/profile/components/profile-page-header'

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
      <Suspense fallback={<ProfileHeaderSkeleton />}>
        <ProfileHeaderBar />
      </Suspense>
      <ContainerInner className="min-h-0 flex-1 gap-4 py-6 grid grid-cols-1 lg:grid-cols-[1fr_4fr]">
        <ProfileAdminSidebar />
        <div className="min-w-0 flex-1">
          <ProfilePageHeader />
          {children}
        </div>
      </ContainerInner>
    </>
  )
}
