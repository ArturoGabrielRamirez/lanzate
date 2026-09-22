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

import { BuyerOrdersList } from '@/features/storefront/components/buyer-orders-list'
import { getBuyerOrdersAction } from '@/features/storefront/orders/actions/get-buyer-orders.action'
import type { BuyerOrdersContainerProps } from '@/features/storefront/types/buyer-orders.types'

export async function BuyerOrdersContainer({ storeId, subdomain, userId }: BuyerOrdersContainerProps) {
  const result = await getBuyerOrdersAction({ userId, storeId, page: 1 })

  if (result.hasError) {
    return (
      <div className="flex flex-col items-center justify-center py-12 text-center">
        <Package className="mb-4 h-12 w-12 text-muted-foreground" />
        <h3 className="mb-2 text-lg font-medium">Error al cargar pedidos</h3>
        <p className="text-muted-foreground">
          Hubo un error al cargar tus pedidos. Por favor, intentá nuevamente más tarde.
        </p>
      </div>
    )
  }

  const { orders, total } = result.payload!

  if (orders.length === 0) {
    return (
      <div className="flex flex-col items-center justify-center py-12 text-center">
        <Package className="mb-4 h-12 w-12 text-muted-foreground" />
        <h3 className="mb-2 text-lg font-medium">No tenés pedidos en esta tienda</h3>
        <p className="text-muted-foreground">
          Cuando realices tu primer pedido aparecerá aquí.
        </p>
      </div>
    )
  }

  return (
    <BuyerOrdersList
      initialOrders={orders}
      total={total}
      userId={userId}
      storeId={storeId}
      subdomain={subdomain}
    />
  )
}
