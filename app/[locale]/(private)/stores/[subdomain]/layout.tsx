import { Suspense } from 'react'

import { Container } from '@/features/global/components/container'
import { StoreHeaderWrapper } from '@/features/layout/components'
import { getStoreBySubdomainAction } from '@/features/stores/actions'
import { StoreHeaderBar, StoreHeaderSkeleton } from '@/features/stores/components'
import { StoreAdminSidebar } from '@/features/stores/components/store-admin-sidebar'
import { StoreBottomNavRegistrar } from '@/features/stores/components/store-bottom-nav-registrar'
import { StorePageHeader } from '@/features/stores/components/store-page-header'

interface StoreSubdomainLayoutProps {
  children: React.ReactNode
  params: Promise<{ subdomain: string; locale: string }>
}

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
}: StoreSubdomainLayoutProps) {
  const { subdomain } = await params
  const storeResult = await getStoreBySubdomainAction(subdomain)
  const storeId = storeResult.payload?.id

  return (
    <>
      <StoreBottomNavRegistrar subdomain={subdomain} storeId={storeId} />
      <StoreHeaderWrapper>
        <Suspense fallback={<StoreHeaderSkeleton />}>
          {subdomain && <StoreHeaderBar subdomain={subdomain} />}
        </Suspense>
      </StoreHeaderWrapper>
      <Container innerClassName="min-h-0 flex-1 gap-4 py-6 grid grid-cols-1 lg:grid-cols-[1fr_4fr]">
        <StoreAdminSidebar subdomain={subdomain} storeId={storeId} />
        <div className="min-w-0 flex-1">
          <StorePageHeader subdomain={subdomain} />
          {children}
        </div>
      </Container>
    </>
  )
}
