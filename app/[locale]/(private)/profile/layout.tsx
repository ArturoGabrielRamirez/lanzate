import { cookies } from 'next/headers'
import { Suspense } from 'react'

import { SectionSidebarLayout } from '@/features/global/components/section-sidebar-layout/section-sidebar-layout'
import { SECTION_SIDEBAR_COOKIE_NAME } from '@/features/global/constants/section-layout.constants'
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
 * Same shell as StoreSubdomainLayout (SectionSidebarLayout):
 * - Sticky header: ProfileHeaderBar + ProfileTopNav (horizontal tabs, the shared SectionTopNav)
 * - Left: ProfileSideNav (sub-options for the active section), collapsible to an
 *   icon rail with Ctrl/⌘+B. The state is the same cookie the store uses, read
 *   here so the first paint already has the right width
 * - Mobile: no toolbar override — the default floating toolbar's Perfil menu
 *   (DefaultFloatingNavRegistrar) holds these same sections and links
 * - Right: page content (children)
 */
export default async function ProfileLayout({ children }: PrivateLayoutProps) {
  const cookieStore = await cookies()
  const sidebarCollapsed = cookieStore.get(SECTION_SIDEBAR_COOKIE_NAME)?.value === 'true'

  return (
    <>
      <ProfileKeyboardShortcutsProvider />
      <SectionSidebarLayout
        initialCollapsed={sidebarCollapsed}
        header={
          <div className="sticky top-0 z-30 bg-background/20 backdrop-blur-sm">
            <Suspense fallback={<ProfileHeaderSkeleton />}>
              <ProfileHeaderBar />
            </Suspense>
            <ProfileTopNav />
          </div>
        }
      >
        <ProfileSideNav />
        <ProfilePageBlueprintFrame>
          {children}
        </ProfilePageBlueprintFrame>
      </SectionSidebarLayout>
    </>
  )
}
