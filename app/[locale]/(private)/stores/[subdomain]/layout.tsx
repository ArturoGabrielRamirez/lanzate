import { notFound } from 'next/navigation'
import { getTranslations } from 'next-intl/server'
import { Suspense } from 'react'

import { requireAuth } from '@/features/auth/utils'
import { Container } from '@/features/global/components/container'
import { StoreHeaderWrapper } from '@/features/layout/components'
import type { AppLayoutPropsWithParams, LocaleSubdomainParams } from '@/features/layout/types'
import { getStoreLayoutDataAction } from '@/features/stores/actions/get-store-layout-data.action'
import { StoreHeaderSkeleton } from '@/features/stores/components'
/* import { StoreAdminSidebar } from '@/features/stores/components/store-admin-sidebar'
 */import { StoreBottomNavRegistrar } from '@/features/stores/components/store-bottom-nav-registrar'
import { StoreHeaderBar } from '@/features/stores/components/store-header-bar'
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
 * Wraps all store sub-routes with a persistent two-column layout:
 * - Left: StoreAdminSidebar (GooeySidebar, always visible)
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
    notFound()
  }

  const { storeId, sidebarAccessContext, notificationsData } = result.payload

  const { isOwner, permissions } = sidebarAccessContext
  const canSeeExpiry = isOwner || permissions.can_manage_stock || permissions.can_approve_batch_adjustments
  const canSeeOrders = isOwner || permissions.can_create_orders || permissions.can_update_orders

  const filteredNotifications = {
    nearExpiryCount: canSeeExpiry ? notificationsData.nearExpiryCount : 0,
    expiredCount: canSeeExpiry ? notificationsData.expiredCount : 0,
    pendingCreditCount: canSeeExpiry ? notificationsData.pendingCreditCount : 0,
    openOrderCount: canSeeOrders ? notificationsData.openOrderCount : 0,
    // recentEvents/unreadEventCount are Notification rows already scoped to
    // the viewing user at write time (resolveNotificationRecipientsData) —
    // unlike the gauges above, they don't need permission re-filtering here.
    unreadEventCount: notificationsData.unreadEventCount,
    recentEvents: notificationsData.recentEvents,
    totalCount:
      (canSeeExpiry
        ? notificationsData.nearExpiryCount + notificationsData.expiredCount + notificationsData.pendingCreditCount
        : 0) + (canSeeOrders ? notificationsData.openOrderCount : 0) + notificationsData.unreadEventCount,
  }

  return (
    <>
      <StoreKeyboardShortcutsProvider subdomain={subdomain} />
      <StoreBottomNavRegistrar subdomain={subdomain} storeId={storeId} />
      <div className="sticky top-0 z-30 bg-background/20 backdrop-blur-sm">
        <StoreHeaderWrapper>
          <Suspense fallback={<StoreHeaderSkeleton />}>
            {subdomain && <StoreHeaderBar subdomain={subdomain} notificationsData={filteredNotifications} />}
          </Suspense>
        </StoreHeaderWrapper>

        <StoreTopNav subdomain={subdomain} notificationsData={filteredNotifications} accessContext={sidebarAccessContext} />
      </div>
      <Container as="section" innerClassName="min-h-0 grid grid-cols-1 lg:grid-cols-[3fr_8fr] xl:grid-cols-[2fr_8fr] 2xl:grid-cols-[250px_1fr] grow" className='grow flex px-0'>
        {/* <StoreAdminSidebar subdomain={subdomain} storeId={storeId} accessContext={sidebarAccessContext} expiryAlertCount={expiryAlertCount} /> */}
        <StoreSideNav subdomain={subdomain} accessContext={sidebarAccessContext} />
        <StorePageBlueprintFrame subdomain={subdomain}>
          {children}
        </StorePageBlueprintFrame>
      </Container>
    </>
  )
}
