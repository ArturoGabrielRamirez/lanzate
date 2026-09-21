'use client'

/**
 * BuyerOrdersList
 *
 * Client component that renders the list of buyer orders with
 * offset-based "Cargar más" pagination using useTransition.
 *
 * - Starts with initialOrders from the server component parent
 * - On "Cargar más" click: calls getBuyerOrdersAction and appends results
 * - Hides the button when all orders have been loaded (orders.length >= total)
 */

import { useState, useTransition } from 'react'
import { useTranslations } from 'next-intl'

import { getBuyerOrdersAction } from '@/features/storefront/orders/actions/get-buyer-orders.action'
import { StorefrontOrderCard } from '@/features/storefront/components/storefront-order-card'
import type { BuyerOrder, BuyerOrdersListProps } from '@/features/storefront/types/buyer-orders.types'
import { Button } from '@/features/shadcn/components/ui/button'

export function BuyerOrdersList({
  initialOrders,
  total,
  userId,
  storeId,
  subdomain,
}: BuyerOrdersListProps) {
  const t = useTranslations('storefront.myOrders')
  const [orders, setOrders] = useState<BuyerOrder[]>(initialOrders)
  const [page, setPage] = useState(1)
  const [isPending, startTransition] = useTransition()

  const hasMore = orders.length < total

  function handleLoadMore() {
    const nextPage = page + 1
    startTransition(async () => {
      const result = await getBuyerOrdersAction({ userId, storeId, page: nextPage })
      if (!result.hasError && result.payload) {
        setOrders((prev) => [...prev, ...result.payload!.orders])
        setPage(nextPage)
      }
    })
  }

  return (
    <div className="space-y-4">
      {orders.map((order) => (
        <StorefrontOrderCard key={order.id} order={order} subdomain={subdomain} />
      ))}

      {hasMore && (
        <div className="flex justify-center pt-2">
          <Button
            variant="outline"
            onClick={handleLoadMore}
            disabled={isPending}
          >
            {isPending ? t('loading') : t('loadMore')}
          </Button>
        </div>
      )}
    </div>
  )
}
