import { Suspense } from 'react'

import { Container } from '@/features/global/components/container'
import type { PrivateLayoutProps } from '@/features/layout/types'
import { ProfileHeaderBar } from '@/features/profile/components/profile-header-bar'
import { ProfileHeaderSkeleton } from '@/features/profile/components/profile-header-skeleton'
import { ProfileKeyboardShortcutsProvider } from '@/features/profile/components/profile-keyboard-shortcuts-provider'
import { ProfilePageBlueprintFrame } from '@/features/profile/components/profile-page-blueprint-frame'
import { ProfileSideNav } from '@/features/profile/components/profile-side-nav'
import { ProfileTopNav } from '@/features/profile/components/profile-top-nav'

/**
 * Profile Layout
 *
 * Wraps all profile sub-routes with a persistent layout, mirroring
 * StoreSubdomainLayout's structure:
 * - Sticky header: ProfileHeaderBar + ProfileTopNav (horizontal tabs)
 * - Left: ProfileSideNav (sub-options for the active section, always visible)
 * - Mobile: no toolbar override — the default floating toolbar's Perfil menu
 *   (DefaultFloatingNavRegistrar) holds these same sections and links
 * - Right: page content (children)
 */
export default function ProfileLayout({ children }: PrivateLayoutProps) {
  return (
    <>
      <ProfileKeyboardShortcutsProvider />
      <div className="sticky top-0 z-30 bg-background/20 backdrop-blur-sm">
        <Suspense fallback={<ProfileHeaderSkeleton />}>
          <ProfileHeaderBar />
        </Suspense>
        <ProfileTopNav />
      </div>
      <Container as="section" innerClassName="min-h-0 grid grid-cols-1 lg:grid-cols-[3fr_8fr] xl:grid-cols-[2fr_8fr] 2xl:grid-cols-[250px_1fr] grow" className='grow flex z-20 px-0 lg:px-4'>
        <ProfileSideNav />
        <ProfilePageBlueprintFrame>
          {children}
        </ProfilePageBlueprintFrame>
      </Container>
    </>
  )
}
