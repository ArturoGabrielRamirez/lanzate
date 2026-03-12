import { notFound } from 'next/navigation'
import { Suspense } from 'react'

import { requireAuth } from '@/features/auth/utils'
import { Container } from '@/features/global/components/container'
import { StoreHeaderWrapper } from '@/features/layout/components'
import type { AppLayoutPropsWithParams, LocaleSubdomainParams } from '@/features/layout/types'
import { StoreHeaderBar, StoreHeaderSkeleton } from '@/features/stores/components'
import { StoreAdminSidebar } from '@/features/stores/components/store-admin-sidebar'
import { StoreBottomNavRegistrar } from '@/features/stores/components/store-bottom-nav-registrar'
import { StorePageHeader } from '@/features/stores/components/store-page-header'
import { getOwnedStoreBySubdomainData } from '@/features/stores/data'

/**
 * Store Subdomain Layout
 *
 * Wraps all store sub-routes with a persistent two-column layout:
 * - Left: StoreAdminSidebar (GooeySidebar, always visible)
 * - Right: page content (children)
 *
 * Note: The store banner is rendered in PrivateHeader (layout above this one).
 */
export default async function StoreSubdomainLayout({
  children,
  params,
}: AppLayoutPropsWithParams<LocaleSubdomainParams>) {
  const { subdomain } = await params

  const { dbUser } = await requireAuth()

  const store = await getOwnedStoreBySubdomainData(subdomain.toLowerCase(), dbUser.id)

  if (!store) {
    notFound()
  }

  const storeId = store.id

  return (
    <>
      <StoreBottomNavRegistrar subdomain={subdomain} storeId={storeId} />
      <StoreHeaderWrapper>
        <Suspense fallback={<StoreHeaderSkeleton />}>
          {subdomain && <StoreHeaderBar subdomain={subdomain} />}
        </Suspense>
      </StoreHeaderWrapper>
      <Container as="section" innerClassName="min-h-0 flex-1 gap-4 py-2 lg:py-6 grid grid-cols-1 lg:grid-cols-[1fr_4fr]" className='grow flex'>
        <StoreAdminSidebar subdomain={subdomain} storeId={storeId} />
        <div className="min-w-0 flex-1 flex flex-col">
          <StorePageHeader subdomain={subdomain} />
          {children}
        </div>
      </Container>
    </>
  )
}
