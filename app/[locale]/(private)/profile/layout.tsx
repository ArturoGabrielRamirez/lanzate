import { Suspense } from 'react'

import { Container } from '@/features/global/components/container'
import type { PrivateLayoutProps } from '@/features/layout/types'
import { ProfileHeaderBar, ProfileHeaderSkeleton, ProfileTopNav, ProfileSideNav, ProfileBottomNavRegistrar } from '@/features/profile/components'
import { ProfileKeyboardShortcutsProvider } from '@/features/profile/components/profile-keyboard-shortcuts-provider'
import { ProfilePageHeader } from '@/features/profile/components/profile-page-header'

/**
 * Profile Layout
 *
 * Wraps all profile sub-routes with a persistent layout, mirroring
 * StoreSubdomainLayout's structure:
 * - Sticky header: ProfileHeaderBar + ProfileTopNav (horizontal tabs)
 * - Left: ProfileSideNav (sub-options for the active section, always visible)
 * - Right: page content (children)
 */
export default function ProfileLayout({ children }: PrivateLayoutProps) {
  return (
    <>
      <ProfileKeyboardShortcutsProvider />
      <ProfileBottomNavRegistrar />
      <div className="sticky top-0 z-30 bg-background/20 backdrop-blur-sm border-b border-border/50">
        <Suspense fallback={<ProfileHeaderSkeleton />}>
          <ProfileHeaderBar />
        </Suspense>
        <ProfileTopNav />
      </div>
      <Container as="section" innerClassName="min-h-0 gap-4 lg:gap-6 grid grid-cols-1 lg:grid-cols-[3fr_8fr] xl:grid-cols-[2fr_8fr] 2xl:grid-cols-[250px_1fr] grow" className='grow flex z-20'>
        <ProfileSideNav />
        <div className="min-w-0 flex-1 flex flex-col py-1.5 pb-4">
          <ProfilePageHeader />
          {children}
        </div>
      </Container>
    </>
  )
}
