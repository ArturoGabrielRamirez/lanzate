import { notFound } from 'next/navigation'
import { getTranslations } from 'next-intl/server'
import { Suspense } from 'react'

import { requireAuth } from '@/features/auth/utils'
import type { SidebarAccessContext } from '@/features/employees/types/employee.types'
import { Container } from '@/features/global/components/container'
import { StoreHeaderWrapper } from '@/features/layout/components'
import type { AppLayoutPropsWithParams, LocaleSubdomainParams } from '@/features/layout/types'
import { StoreHeaderSkeleton } from '@/features/stores/components'
import { StoreAdminSidebar } from '@/features/stores/components/store-admin-sidebar'
import { StoreBottomNavRegistrar } from '@/features/stores/components/store-bottom-nav-registrar'
import { StoreHeaderBar } from '@/features/stores/components/store-header-bar'
import { StoreKeyboardShortcutsProvider } from '@/features/stores/components/store-keyboard-shortcuts-provider'
import { StorePageHeader } from '@/features/stores/components/store-page-header'
import { getExpiryAlertCountData } from '@/features/product-expiry/data'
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

  const { dbUser } = await requireAuth()

  const accessContext = await getStoreAccessContextData(subdomain, dbUser.id)

  if (!accessContext) {
    notFound()
  }

  const storeId = accessContext.store.id

  // Construct a serializable version for the client sidebar (strips Store object with Decimal fields)
  const sidebarAccessContext: SidebarAccessContext = accessContext.isOwner
    ? { isOwner: true, permissions: null }
    : { isOwner: false, permissions: accessContext.permissions }

  const expiryAlertCount = await getExpiryAlertCountData(storeId)

  return (
    <>
      <StoreKeyboardShortcutsProvider subdomain={subdomain} />
      <StoreBottomNavRegistrar subdomain={subdomain} storeId={storeId} />
      <StoreHeaderWrapper>
        <Suspense fallback={<StoreHeaderSkeleton />}>
          {subdomain && <StoreHeaderBar subdomain={subdomain} />}
        </Suspense>
      </StoreHeaderWrapper>
      <Container as="section" innerClassName="min-h-0 flex-1 gap-4 lg:gap-6 py-2 lg:py-6 grid grid-cols-1 lg:grid-cols-[4fr_8fr] xl:grid-cols-[3fr_8fr] 2xl:grid-cols-[2fr_8fr]" className='grow flex'>
        <StoreAdminSidebar subdomain={subdomain} storeId={storeId} accessContext={sidebarAccessContext} expiryAlertCount={expiryAlertCount} />
        <div className="min-w-0 flex-1 flex flex-col">
          <StorePageHeader subdomain={subdomain} />
          {children}
        </div>
      </Container>
    </>
  )
}
