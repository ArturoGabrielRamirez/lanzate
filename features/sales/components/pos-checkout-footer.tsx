"use client"

import { CreditCard, Package, Truck } from 'lucide-react'
import { useTranslations } from 'next-intl'

import { Button } from '@/features/global/components/button/button'
import { ToggleGroup } from '@/features/global/components/toggle-group/toggle-group'
import { Text } from '@/features/global/components/typography/text/text'
import { formatCurrency } from '@/features/global/utils/format-currency'
import { PosToolbar } from '@/features/sales/components/pos-toolbar'
import { useSelectedBranch } from '@/features/sales/hooks/use-selected-branch'
import { useSelectedStore } from '@/features/sales/hooks/use-selected-store'
import type { PosCheckoutFooterProps } from '@/features/sales/types'
import { resolveBranchFulfillmentOptions } from '@/features/sales/utils/resolve-branch-fulfillment-options'
import { cn } from '@/features/shadcn/utils/cn'

export function PosCheckoutFooter({
  cartItems,
  taxRate,
  fulfillmentType,
  totals,
  isEstimated,
  minimumOrderAmount,
  onFulfillmentToggle,
  onCheckout,
  onToolbarAction,
}: PosCheckoutFooterProps) {
  const t = useTranslations('store.sales.pos')
  const { selectedBranch } = useSelectedBranch()
  const { selectedStore } = useSelectedStore()
  const totalItems = cartItems.reduce((acc, item) => acc + item.quantity, 0)
  // All amounts come from the server cart preview — what the sale will charge
  const { subtotal, discountTotal, taxTotal: taxAmount, shippingTotal: shippingCost, total } = totals
  const hasTax = taxRate > 0
  const isEmpty = cartItems.length === 0
  const belowMinimum = !isEmpty && totals.belowMinimum
  const fulfillmentOptions = resolveBranchFulfillmentOptions(
    selectedBranch,
    selectedStore?.defaultFulfillmentType,
    fulfillmentType
  )
  const isDelivery = fulfillmentOptions.resolvedFulfillmentType === 'DELIVERY'
  const canToggleFulfillment = fulfillmentOptions.allowedModes.length > 1 && !fulfillmentOptions.isBlocked

  return (
    <div className='flex flex-col gap-4'>
      {!isEmpty && (
        <div className="flex flex-col gap-1 py-2 border-t border-border/40">
          <div className="flex items-center justify-between">
            <Text size="xs" className="text-muted-foreground">
              {t('subtotal')} ({totalItems} {totalItems === 1 ? t('item') : t('items')})
            </Text>
            <Text size="xs" className="font-mono tabular-nums text-muted-foreground">
              {formatCurrency(subtotal)}
            </Text>
          </div>

          {discountTotal > 0 && (
            <div className="flex items-center justify-between">
              <Text size="xs" className="text-muted-foreground">
                {t('discount')}
              </Text>
              <Text size="xs" className="font-mono tabular-nums text-muted-foreground">
                -{formatCurrency(discountTotal)}
              </Text>
            </div>
          )}

          {hasTax && (
            <div className="flex items-center justify-between">
              <Text size="xs" className="text-muted-foreground">
                {t('tax', { rate: `${taxRate % 1 === 0 ? taxRate.toFixed(0) : taxRate}%` })}
              </Text>
              <Text size="xs" className="font-mono tabular-nums text-muted-foreground">
                {formatCurrency(taxAmount)}
              </Text>
            </div>
          )}

          {/* Fulfillment toggle + shipping row */}
          <div className="flex items-center justify-between">
            {canToggleFulfillment ? (
              <ToggleGroup
                size="sm"
                aria-label={t('fulfillment.label')}
                options={[
                  { value: 'DELIVERY', label: t('fulfillment.delivery'), icon: <Truck className="size-3" /> },
                  { value: 'PICKUP', label: t('fulfillment.pickup'), icon: <Package className="size-3" /> },
                ]}
                value={fulfillmentOptions.resolvedFulfillmentType}
                onValueChange={onFulfillmentToggle}
              />
            ) : (
              <div
                className={cn(
                  'flex items-center gap-1.5 rounded-md px-2 py-0.5 text-xs',
                  isDelivery ? 'bg-primary/10 text-primary' : 'text-muted-foreground',
                )}
              >
                {isDelivery
                  ? <Truck className="size-3" />
                  : <Package className="size-3" />
                }
                {isDelivery ? t('fulfillment.delivery') : t('fulfillment.pickup')}
              </div>
            )}
            <Text size="xs" className={cn('font-mono tabular-nums', isDelivery && shippingCost > 0 ? 'text-foreground' : 'text-muted-foreground')}>
              {isDelivery
                ? shippingCost > 0 ? formatCurrency(shippingCost) : t('fulfillment.freeShipping')
                : '—'
              }
            </Text>
          </div>

          <div className="flex items-center justify-between mt-1">
            <Text size="sm" weight="semibold">
              {t('total')}
            </Text>
            <Text size="lg" className="font-mono tabular-nums font-semibold">
              {formatCurrency(total)}
            </Text>
          </div>

          {isEstimated && (
            <Text size="xs" className="text-muted-foreground">
              {t('estimatedPrice')}
            </Text>
          )}

          {belowMinimum && (
            <Text size="xs" className="text-amber-600 dark:text-amber-400">
              {t('minimumOrderWarning', { amount: formatCurrency(minimumOrderAmount!) })}
            </Text>
          )}
        </div>
      )}

      <PosToolbar onAction={onToolbarAction} />

      <Button
        variant="default"
        size="default"
        disabled={isEmpty || fulfillmentOptions.isBlocked || belowMinimum}
        onClick={onCheckout}
        startIcon={<CreditCard />}
        shortcutKey={isEmpty || fulfillmentOptions.isBlocked || belowMinimum ? undefined : 'C'}
        className={cn(
          'w-full min-h-10',
          !isEmpty && 'bg-emerald-600 hover:bg-emerald-500 active:bg-emerald-700 text-white border-0',
        )}
      >
        {isEmpty ? t('addItemsToCheckout') : `${t('checkoutCta')} ${formatCurrency(total)}`}
      </Button>
    </div>
  )
}
