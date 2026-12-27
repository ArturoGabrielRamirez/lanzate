'use client'

import { format } from 'date-fns'
import { RefreshCw, Trash2 } from 'lucide-react'
import { useTranslations } from 'next-intl'
import { useState } from 'react'
import { toast } from 'sonner'

import { Badge } from '@/features/global/components/badge/badge'
import { Button } from '@/features/global/components/button/button'
import { ConfirmDialog } from '@/features/global/components/dialog/confirm-dialog'
import { Text } from '@/features/global/components/typography/text/text'
import { formatCurrency } from '@/features/global/utils/format-currency'
import { translateMessageKey } from '@/features/global/utils/translate-message-key'
import { discardOfflineSaleAction } from '@/features/sales/actions/discard-offline-sale.action'
import { PosOfflineCashShiftOperations } from '@/features/sales/components/pos-offline-cash-shift-operations'
import type { OfflineQueueState, PendingOrder } from '@/features/sales/types/offline-queue.types'
import { syncErrorMessageKey } from '@/features/sales/utils/sync-error-message-key'

/** Total the cashier saw (expectedTotal), falling back to the sum of payments for legacy queued sales. */
function queuedTotal(order: PendingOrder): number {
  return order.orderData.expectedTotal ?? (order.orderData.payments ?? []).reduce((sum, p) => sum + p.amount, 0)
}

export interface PosOfflineQueueListProps {
  queue: OfflineQueueState
  /** Store of the POS, for a legacy sale that carries none; every other sale is discarded with its own `storeId`. */
  storeId: string | null
  /** The intro text and the "N waiting for another user" line (the POS drawer shows them; the global panel has its own). */
  showIntro?: boolean
  /** Text for an empty list; `null` shows nothing (the global panel has its own empty state). */
  showEmpty?: boolean
}

/**
 * The sales and shift operations still on this device: time, total, items, payment, status and — when the server
 * rejected them — the reason in plain language. Shared by the POS drawer and the global status panel. "Retry now" for
 * any sale; "Discard" only for sales in review, authorized and logged server-side (can_update_orders) with the
 * sale's own store before removing it here.
 */
export function PosOfflineQueueList({ queue, storeId, showIntro = true, showEmpty = true }: PosOfflineQueueListProps) {
  const t = useTranslations('store.sales.offline')
  const tGlobal = useTranslations()
  // The cashier sees each method by name, a custom "Otro" one included —
  // before this showed the raw enum (sales-bajo-custom-method-surcharge.md, O3)
  const tMethod = useTranslations('orders.paymentMethod')
  const describeMethods = (payments: Array<{ method: string; customLabel?: string }> | undefined) =>
    (payments ?? []).map((p) => p.customLabel ?? tMethod(p.method as Parameters<typeof tMethod>[0])).join(' + ')
  const [toDiscard, setToDiscard] = useState<PendingOrder | null>(null)
  const [isDiscarding, setIsDiscarding] = useState(false)

  async function handleDiscard() {
    // The sale's own store (the global panel lists the sales of every store); a legacy sale without one uses the POS's
    const discardStoreId = toDiscard?.storeId ?? toDiscard?.orderData.storeId ?? storeId
    if (!toDiscard || !discardStoreId) return
    setIsDiscarding(true)
    const result = await discardOfflineSaleAction({
      storeId: discardStoreId,
      clientReferenceId: toDiscard.id,
      queuedAt: toDiscard.metadata.timestamp,
      total: queuedTotal(toDiscard),
      items: toDiscard.orderData.items.map((i) => ({ productId: i.productId, variantId: i.variantId, quantity: i.quantity })),
      payments: (toDiscard.orderData.payments ?? []).map((p) => ({ method: p.method, amount: p.amount })),
      error: toDiscard.metadata.error,
    }).catch(() => null)
    setIsDiscarding(false)

    if (!result || result.hasError) {
      toast.error(result ? translateMessageKey(result.message, tGlobal, t('discardError')) : t('discardError'))
      return
    }
    await queue.removeLocal(toDiscard.id)
    setToDiscard(null)
    toast.success(t('discarded'))
  }

  return (
    <>
      {showIntro && <Text size="caption" className="py-2">{t('explanation')}</Text>}

      {showIntro && queue.waitingOtherOwner > 0 && (
        <Text size="caption" tone="warning" className="py-2">
          {t('waitingOtherOwner', { count: queue.waitingOtherOwner })}
        </Text>
      )}

      {/* Cash registers stage 19: shift operations made without connection */}
      <PosOfflineCashShiftOperations queue={queue} />

      {showEmpty && queue.orders.length === 0 && (queue.cashShiftOperations?.length ?? 0) === 0 && (
        <Text size="xs" align="center" className="py-8">{t('empty')}</Text>
      )}

      {queue.orders.map((order) => {
        const status = order.metadata.status
        const errorKey = syncErrorMessageKey(order.metadata.error)
        const methods = describeMethods(order.orderData.payments)
        const itemCount = order.orderData.items.reduce((sum, i) => sum + i.quantity, 0)

        return (
          <div key={order.id} className="flex flex-col gap-1.5 py-3 border-b border-border/40 last:border-0">
            <div className="flex items-center justify-between gap-2">
              <Text as="span" size="caption" mono>
                {format(new Date(order.metadata.timestamp), 'dd/MM HH:mm')}
              </Text>
              <Badge
                size="sm"
                variant={status === 'requires_review' ? 'danger' : status === 'syncing' ? 'info' : 'warning'}
              >
                {t(`status.${status}`)}
              </Badge>
            </div>

            <div className="flex items-center justify-between gap-2">
              <span className="text-xs">
                {t('itemCount', { count: itemCount })}{methods ? ` · ${methods}` : ''}
              </span>
              <span className="text-sm font-semibold tabular-nums">{formatCurrency(queuedTotal(order))}</span>
            </div>

            {status === 'failed' && order.metadata.nextRetryAt && (
              <Text as="span" size="2xs">
                {t('nextRetry', { time: format(new Date(order.metadata.nextRetryAt), 'HH:mm:ss') })}
              </Text>
            )}

            {errorKey && status === 'requires_review' && (
              <Text as="span" size="2xs" tone="destructive">{t(`errors.${errorKey}`)}</Text>
            )}

            {status !== 'syncing' && (
              <div className="flex items-center gap-2 pt-1">
                <Button
                  type="button"
                  variant="outline"
                  size="xs"
                  startIcon={<RefreshCw size={12} />}
                  onClick={() => void queue.retryNow(order.id)}
                >
                  {t('retryNow')}
                </Button>
                {status === 'requires_review' && (
                  <Button
                    type="button"
                    variant="ghost"
                    size="xs"
                    startIcon={<Trash2 size={12} />}
                    onClick={() => setToDiscard(order)}
                    className="text-destructive!"
                  >
                    {t('discard')}
                  </Button>
                )}
              </div>
            )}
          </div>
        )
      })}

      <ConfirmDialog
        open={toDiscard !== null}
        onOpenChange={(v) => { if (!v) setToDiscard(null) }}
        title={t('discardTitle')}
        description={
          toDiscard
            ? t('discardDescription', {
                time: format(new Date(toDiscard.metadata.timestamp), 'dd/MM HH:mm'),
                total: formatCurrency(queuedTotal(toDiscard)),
                count: toDiscard.orderData.items.reduce((sum, i) => sum + i.quantity, 0),
                methods: describeMethods(toDiscard.orderData.payments) || '—',
              })
            : undefined
        }
        confirmLabel={t('discardConfirm')} confirmAction="delete"
        variant="destructive"
        isPending={isDiscarding}
        onConfirm={() => void handleDiscard()}
      />
    </>
  )
}
