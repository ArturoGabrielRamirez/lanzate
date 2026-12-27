/**
 * BuyerOrdersContainer
 *
 * Server component that fetches the first page of orders for an
 * authenticated buyer scoped to the current store and renders one of:
 *
 * - Error state:  data fetch failed
 * - Empty state:  buyer has no orders in this store
 * - List state:   renders BuyerOrdersList with "Cargar más" pagination
 *
 * Pattern adapted from backup/features/orders/components/my-orders-container.tsx.
 */

import { Package } from 'lucide-react'
import { getTranslations } from 'next-intl/server'

import { BuyerOrdersList } from '@/features/storefront/components/buyer-orders-list'
import { STOREFRONT_MUTED_TEXT_STYLE } from '@/features/storefront/constants/storefront-ui.constants'
import { getBuyerOrdersAction } from '@/features/storefront/orders/actions/get-buyer-orders.action'
import type { BuyerOrdersContainerProps } from '@/features/storefront/types/buyer-orders.types'

export async function BuyerOrdersContainer({ storeId, subdomain }: BuyerOrdersContainerProps) {
  const t = await getTranslations('storefront.myOrders')
  const result = await getBuyerOrdersAction({ storeId, page: 1 })

  if (result.hasError) {
    return (
      <div className="flex flex-col items-center justify-center py-12 text-center">
        <Package className="mb-4 h-12 w-12" style={STOREFRONT_MUTED_TEXT_STYLE} />
        <h3 className="mb-2 text-lg font-medium" style={{ color: 'var(--sf-text)' }}>
          {t('errorTitle')}
        </h3>
        <p style={STOREFRONT_MUTED_TEXT_STYLE}>{t('errorBody')}</p>
      </div>
    )
  }

  const { orders, total } = result.payload!

  if (orders.length === 0) {
    return (
      <div className="flex flex-col items-center justify-center py-12 text-center">
        <Package className="mb-4 h-12 w-12" style={STOREFRONT_MUTED_TEXT_STYLE} />
        <h3 className="mb-2 text-lg font-medium" style={{ color: 'var(--sf-text)' }}>
          {t('emptyTitle')}
        </h3>
        <p style={STOREFRONT_MUTED_TEXT_STYLE}>{t('emptyBody')}</p>
      </div>
    )
  }

  return (
    <BuyerOrdersList
      initialOrders={orders}
      total={total}
      storeId={storeId}
      subdomain={subdomain}
    />
  )
}
