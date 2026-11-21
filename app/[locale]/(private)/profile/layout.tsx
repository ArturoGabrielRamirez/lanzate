import { Suspense } from 'react'

import { Container } from '@/features/global/components/container'
import {
  SECTION_SIDEBAR_EXPANDED_WIDTH_CLASSNAME,
  SECTION_SIDEBAR_GRID_CLASSNAME,
} from '@/features/global/constants/section-layout.constants'
import type { PrivateLayoutProps } from '@/features/layout/types'
import { ProfileHeaderBar } from '@/features/profile/components/profile-header-bar'
import { ProfileHeaderSkeleton } from '@/features/profile/components/profile-header-skeleton'
import { ProfileKeyboardShortcutsProvider } from '@/features/profile/components/profile-keyboard-shortcuts-provider'
import { ProfilePageBlueprintFrame } from '@/features/profile/components/profile-page-blueprint-frame'
import { ProfileSideNav } from '@/features/profile/components/profile-side-nav'
import { ProfileTopNav } from '@/features/profile/components/profile-top-nav'
import { cn } from '@/features/shadcn/utils/cn'

/**
 * Profile Layout
 *
 * Wraps all profile sub-routes with a persistent layout, mirroring
 * StoreSubdomainLayout's structure:
 * - Sticky header: ProfileHeaderBar + ProfileTopNav (horizontal tabs, the shared SectionTopNav)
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
      {/* Same grid and seam as the store layout (StoreSidebarLayout), at the fixed
          expanded width. lg:-mt-px: the sheets' top border slides under
          ProfileTopNav's bottom rule, so both read as one line. */}
      <Container
        as="section"
        innerClassName={cn(SECTION_SIDEBAR_GRID_CLASSNAME, SECTION_SIDEBAR_EXPANDED_WIDTH_CLASSNAME)}
        className="grow flex z-20 px-0 lg:-mt-px"
      >
        <ProfileSideNav />
        <ProfilePageBlueprintFrame>
          {children}
        </ProfilePageBlueprintFrame>
      </Container>
    </>
  )
}
