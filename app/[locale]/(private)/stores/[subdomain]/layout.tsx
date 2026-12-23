import { cookies } from 'next/headers'
import { getTranslations } from 'next-intl/server'
import { Suspense } from 'react'

import { requireAuth } from '@/features/auth/utils'
import { SectionSidebarLayout } from '@/features/global/components/section-sidebar-layout/section-sidebar-layout'
import { SECTION_SIDEBAR_COOKIE_NAME } from '@/features/global/constants/section-layout.constants'
import { notFoundOrThrow } from '@/features/global/utils/not-found-or-throw'
import { StoreHeaderWrapper } from '@/features/layout/components'
import type { AppLayoutPropsWithParams, LocaleSubdomainParams } from '@/features/layout/types'
import { getStoreLayoutDataAction } from '@/features/stores/actions/get-store-layout-data.action'
/* import { StoreAdminSidebar } from '@/features/stores/components/store-admin-sidebar'
 */import { StoreFloatingNavRegistrar } from '@/features/stores/components/store-floating-nav-registrar'
import { StoreHeaderBar } from '@/features/stores/components/store-header-bar'
// Direct file, not the stores components barrel: from this Server Component every 'use client' export
// of the barrel (stores grid with the Navi chat card, create-store form, stores list...) would become
// a client reference of every store page
import { StoreHeaderSkeleton } from '@/features/stores/components/store-header-skeleton'
import { StoreKeyboardShortcutsProvider } from '@/features/stores/components/store-keyboard-shortcuts-provider'
import { StorePageBlueprintFrame } from '@/features/stores/components/store-page-blueprint-frame'
import { StoreSideNav } from '@/features/stores/components/store-side-nav'
import { StoreTopNav } from '@/features/stores/components/store-top-nav'
import { getStoreAccessContextData } from '@/features/stores/data'

import type { Metadata } from 'next'

export async function generateMetadata({
  params,
}: AppLayoutPropsWithParams<LocaleSubdomainParams>): Promise<Metadata> {
  const { locale, subdomain } = await params
  const t = await getTranslations({ locale, namespace: 'store.meta' })

  const { dbUser } = await requireAuth()
  const accessContext = await getStoreAccessContextData(subdomain, dbUser.id)

  if (!accessContext) {
    return {
      title: t('stores.title'),
      description: t('stores.description'),
      robots: { index: false, follow: false },
    }
  }

  return {
    title: {
      template: `${accessContext.store.name} | %s`,
      default: accessContext.store.name,
    },
    description: accessContext.store.description ?? t('defaultDescription'),
    robots: { index: false, follow: false },
  }
}

/**
 * Store Subdomain Layout
 *
 * Wraps all store sub-routes with a persistent two-column layout
 * (SectionSidebarLayout, shared with the profile):
 * - Left: StoreSideNav, collapsible to an icon rail (state read from a cookie
 *   here so the first paint already has the right width)
 * - Right: page content (children)
 *
 * Allows both store owners and active employees to access this layout.
 * Individual pages are responsible for checking specific permissions.
 */
export default async function StoreSubdomainLayout({
  children,
  params,
}: AppLayoutPropsWithParams<LocaleSubdomainParams>) {
  const { subdomain } = await params

  const result = await getStoreLayoutDataAction(subdomain)

  if (result.hasError || !result.payload) {
    notFoundOrThrow(result)
  }

  const { storeId, sidebarAccessContext, notificationsData } = result.payload

  const cookieStore = await cookies()
  const sidebarCollapsed = cookieStore.get(SECTION_SIDEBAR_COOKIE_NAME)?.value === 'true'

  const { isOwner, permissions } = sidebarAccessContext
  const canSeeExpiry = isOwner || permissions.can_manage_stock || permissions.can_approve_batch_adjustments
  const canSeeOrders = isOwner || permissions.can_create_orders || permissions.can_update_orders

  const filteredNotifications = {
    alertItems: canSeeExpiry ? notificationsData.alertItems : [],
    openOrderCount: canSeeOrders ? notificationsData.openOrderCount : 0,
    // recentEvents/unreadEventCount are Notification rows already scoped to
    // the viewing user at write time (resolveNotificationRecipientsData) —
    // unlike the alerts/orders above, they don't need permission re-filtering here.
    unreadEventCount: notificationsData.unreadEventCount,
    recentEvents: notificationsData.recentEvents,
    totalCount:
      (canSeeExpiry ? notificationsData.alertItems.length : 0) +
      (canSeeOrders ? notificationsData.openOrderCount : 0) +
      notificationsData.unreadEventCount,
  }

  return (
    <>
      <StoreKeyboardShortcutsProvider subdomain={subdomain} />
      <StoreFloatingNavRegistrar subdomain={subdomain} storeId={storeId} accessContext={sidebarAccessContext} />
      <SectionSidebarLayout
        initialCollapsed={sidebarCollapsed}
        header={
          <div className="sticky top-0 z-30 bg-background/20 backdrop-blur-sm">
            <StoreHeaderWrapper>
              <Suspense fallback={<StoreHeaderSkeleton />}>
                {subdomain && <StoreHeaderBar subdomain={subdomain} notificationsData={filteredNotifications} />}
              </Suspense>
            </StoreHeaderWrapper>

            <StoreTopNav subdomain={subdomain} accessContext={sidebarAccessContext} />
          </div>
        }
      >
        {/* <StoreAdminSidebar subdomain={subdomain} storeId={storeId} accessContext={sidebarAccessContext} expiryAlertCount={expiryAlertCount} /> */}
        <StoreSideNav subdomain={subdomain} storeId={storeId} accessContext={sidebarAccessContext} />
        <StorePageBlueprintFrame subdomain={subdomain}>
          {children}
        </StorePageBlueprintFrame>
      </SectionSidebarLayout>
    </>
  )
}
