'use client'

/**
 * OrderTrackingClient
 *
 * Client component that wraps the order tracking page with live polling.
 * - Polls getStorefrontOrderTrackingAction every 30 seconds
 * - Stops polling when lifecycleStatus is COMPLETED or CANCELLED
 * - Shows "Updated X seconds ago" counter with a "Refresh" button
 * - Renders PaymentInstructionsCard, OrderSummarySection, OrderStatusTimeline
 * - Renders PostCheckoutBanner for anonymous orders (userId === null) that
 *   have a customerEmail, inviting the buyer to create an account
 */

import { useCallback, useEffect, useRef, useState, useTransition } from 'react'
import { RefreshCw, CheckCircle2 } from 'lucide-react'
import { useTranslations } from 'next-intl'

import { Button } from '@/features/shadcn/components/ui/button'
import { Skeleton } from '@/features/shadcn/components/ui/skeleton'
import { getStorefrontOrderTrackingAction } from '@/features/storefront/orders/actions/get-storefront-order-tracking.action'
import { PaymentInstructionsCard } from '@/features/storefront/components/payment-instructions-card'
import { OrderSummarySection } from '@/features/storefront/components/order-summary-section'
import { OrderStatusTimeline } from '@/features/storefront/components/order-status-timeline'
import { PostCheckoutBanner } from '@/features/storefront/components/post-checkout-banner'
import type { OrderTrackingClientProps, OrderTrackingData } from '@/features/storefront/types/tracking.types'

const TERMINAL_STATUSES = new Set(['COMPLETED', 'CANCELLED'])
const POLL_INTERVAL_MS = 30_000

export function OrderTrackingClient({ initialData, subdomain }: OrderTrackingClientProps) {
  const t = useTranslations('storefront.orderTracking')
  const [data, setData] = useState<OrderTrackingData>(initialData)
  const [secondsAgo, setSecondsAgo] = useState(0)
  const [isPolling, startPollingTransition] = useTransition()

  const pollIntervalRef = useRef<ReturnType<typeof setInterval> | null>(null)
  const secondsIntervalRef = useRef<ReturnType<typeof setInterval> | null>(null)
  const isTerminal = TERMINAL_STATUSES.has(data.lifecycleStatus)

  // Format elapsed seconds into a compact human-readable string
  function formatElapsed(secs: number): string {
    if (secs < 60) return `${secs}s`
    const mins = Math.floor(secs / 60)
    if (mins < 60) return `${mins}m`
    const hrs = Math.floor(mins / 60)
    const remMins = mins % 60
    return remMins > 0 ? `${hrs}h ${remMins}m` : `${hrs}h`
  }

  // ── Poll function ───────────────────────────────────────────────────────
  const poll = useCallback(() => {
    startPollingTransition(async () => {
      const result = await getStorefrontOrderTrackingAction({ orderId: data.orderId })
      if (!result.hasError && result.payload) {
        setData(result.payload)
        setSecondsAgo(0)
      }
    })
  }, [data.orderId])

  // ── 30-second poll interval ─────────────────────────────────────────────
  useEffect(() => {
    if (isTerminal) return

    pollIntervalRef.current = setInterval(poll, POLL_INTERVAL_MS)
    return () => {
      if (pollIntervalRef.current) clearInterval(pollIntervalRef.current)
    }
  }, [poll, isTerminal])

  // ── "Updated X ago" counter — stops when order is terminal ────────────
  useEffect(() => {
    if (isTerminal) {
      if (secondsIntervalRef.current) clearInterval(secondsIntervalRef.current)
      return
    }
    secondsIntervalRef.current = setInterval(() => {
      setSecondsAgo((s) => s + 1)
    }, 1000)
    return () => {
      if (secondsIntervalRef.current) clearInterval(secondsIntervalRef.current)
    }
  }, [isTerminal])

  // ── Manual refresh ──────────────────────────────────────────────────────
  function handleRefresh() {
    poll()
    // Reset the automatic poll timer so it doesn't fire right after manual refresh
    if (pollIntervalRef.current) {
      clearInterval(pollIntervalRef.current)
    }
    if (!isTerminal) {
      pollIntervalRef.current = setInterval(poll, POLL_INTERVAL_MS)
    }
  }

  const shouldShowPaymentInstructions =
    data.paymentStatus === 'UNPAID' &&
    data.paymentMethod !== null &&
    data.paymentMethod.type !== 'MERCADOPAGO'

  const whatsappUrl = data.branchPhone
    ? (() => {
        const phone = data.branchPhone.replace(/\D/g, '')
        const orderNum = String(data.saleNumber).padStart(4, '0')
        const itemsList = data.items
          .map((i) => `• ${i.productName} x${i.quantity}`)
          .join('\n')
        const fulfillmentLabel =
          data.fulfillmentType === 'PICKUP'
            ? `${t('fulfillment.pickup')} — ${data.branchName}`
            : data.fulfillmentType === 'DELIVERY'
            ? t('fulfillment.delivery')
            : null
        const lines = [
          t('contact.whatsappGreeting', { orderNumber: orderNum }),
          itemsList,
          `${t('contact.whatsappTotal')}: ${data.currency} $${data.total.toFixed(2)}`,
          fulfillmentLabel,
        ]
          .filter(Boolean)
          .join('\n')
        return `https://wa.me/${phone}?text=${encodeURIComponent(lines)}`
      })()
    : null

  function getStatusLabel(): string {
    const time = formatElapsed(secondsAgo)
    if (data.lifecycleStatus === 'COMPLETED') return t('status.completedAgo', { time })
    if (data.lifecycleStatus === 'CANCELLED') return t('status.cancelledAgo', { time })
    if (data.lifecycleStatus === 'REFUNDED') return t('status.refundedAgo', { time })
    return t('status.updatedAgo', { time })
  }

  return (
    <div className="space-y-6">
      {/* ── Post-checkout banner — shown only for anonymous orders with an email ── */}
      {data.userId === null && data.customerEmail !== null && (
        <PostCheckoutBanner orderId={data.orderId} customerEmail={data.customerEmail} subdomain={subdomain} />
      )}

      {/* ── Status bar ──────────────────────────────────────────────── */}
      <div className="flex items-center justify-between">
        <span className="text-xs text-muted-foreground">
          {isPolling ? t('status.refreshing') : getStatusLabel()}
        </span>
        {!isTerminal && (
          <Button
            variant="ghost"
            size="sm"
            onClick={handleRefresh}
            disabled={isPolling}
          >
            <RefreshCw className={`mr-1 h-3 w-3 ${isPolling ? 'animate-spin' : ''}`} />
            {t('status.refresh')}
          </Button>
        )}
      </div>

      {/* ── Payment: instructions (UNPAID) or confirmation (PAID) ── */}
      {shouldShowPaymentInstructions && (
        <PaymentInstructionsCard paymentMethod={data.paymentMethod!} />
      )}
      {data.payments.length > 0 && (
        <PaymentConfirmationCard payments={data.payments} currency={data.currency} t={t} />
      )}

      {/* ── Order summary ────────────────────────────────────────── */}
      {isPolling ? (
        <Skeleton className="h-48 w-full" />
      ) : (
        <OrderSummarySectionClient data={data} />
      )}

      {/* ── WhatsApp contact ─────────────────────────────────────── */}
      {whatsappUrl && (
        <a
          href={whatsappUrl}
          target="_blank"
          rel="noopener noreferrer"
          className="flex w-full items-center justify-center gap-2 rounded-lg border border-green-500/40 bg-green-500/5 px-4 py-3 text-sm font-medium text-green-700 transition-colors hover:bg-green-500/10 dark:text-green-400"
        >
          <WhatsAppIcon className="h-4 w-4" />
          {t('contact.whatsapp')}
        </a>
      )}

      {/* ── Status timeline ──────────────────────────────────────── */}
      <div className="space-y-3">
        <h2 className="text-lg font-semibold">{t('timeline.title')}</h2>
        <OrderStatusTimeline events={data.events} />
      </div>
    </div>
  )
}

/**
 * Client-side wrapper for OrderSummarySection since it's a server component
 * but OrderTrackingClient is client-side with dynamic data.
 */
function OrderSummarySectionClient({ data }: { data: OrderTrackingData }) {
  const t = useTranslations('storefront.orderTracking.orderSummary')

  return (
    <div className="rounded-lg border p-4 space-y-3">
      <div className="flex items-center justify-between">
        <h2 className="font-semibold">
          {t('title')} #{String(data.saleNumber).padStart(4, '0')}
        </h2>
        {data.fulfillmentType && (
          <span className="rounded-full bg-secondary px-2 py-0.5 text-xs">
            {data.fulfillmentType === 'PICKUP' ? t('pickup') : t('delivery')}
          </span>
        )}
      </div>
      <p className="text-sm text-muted-foreground">{data.branchName}</p>

      <div className="space-y-1">
        {data.items.map((item, idx) => (
          <div key={idx} className="flex justify-between text-sm">
            <span className="text-muted-foreground">
              {item.productName} × {item.quantity}
            </span>
            <span>${item.lineTotal.toFixed(2)}</span>
          </div>
        ))}
      </div>

      <div className="flex justify-between border-t pt-2 font-semibold">
        <span>{t('total')}</span>
        <span>{data.currency} ${data.total.toFixed(2)}</span>
      </div>
    </div>
  )
}

// ── WhatsAppIcon ─────────────────────────────────────────────────────────────

function WhatsAppIcon({ className }: { className?: string }) {
  return (
    <svg role="img" viewBox="0 0 24 24" className={className} fill="currentColor" aria-hidden="true">
      <path d="M17.472 14.382c-.297-.149-1.758-.867-2.03-.967-.273-.099-.471-.148-.67.15-.197.297-.767.966-.94 1.164-.173.199-.347.223-.644.075-.297-.15-1.255-.463-2.39-1.475-.883-.788-1.48-1.761-1.653-2.059-.173-.297-.018-.458.13-.606.134-.133.298-.347.446-.52.149-.174.198-.298.298-.497.099-.198.05-.371-.025-.52-.075-.149-.669-1.612-.916-2.207-.242-.579-.487-.5-.669-.51-.173-.008-.371-.01-.57-.01-.198 0-.52.074-.792.372-.272.297-1.04 1.016-1.04 2.479 0 1.462 1.065 2.875 1.213 3.074.149.198 2.096 3.2 5.077 4.487.709.306 1.262.489 1.694.625.712.227 1.36.195 1.871.118.571-.085 1.758-.719 2.006-1.413.248-.694.248-1.289.173-1.413-.074-.124-.272-.198-.57-.347m-5.421 7.403h-.004a9.87 9.87 0 0 1-5.031-1.378l-.361-.214-3.741.982.998-3.648-.235-.374a9.86 9.86 0 0 1-1.51-5.26c.001-5.45 4.436-9.884 9.888-9.884 2.64 0 5.122 1.03 6.988 2.898a9.825 9.825 0 0 1 2.893 6.994c-.003 5.45-4.437 9.884-9.885 9.884m8.413-18.297A11.815 11.815 0 0 0 12.05 0C5.495 0 .16 5.335.157 11.892c0 2.096.547 4.142 1.588 5.945L.057 24l6.305-1.654a11.882 11.882 0 0 0 5.683 1.448h.005c6.554 0 11.89-5.335 11.893-11.893a11.821 11.821 0 0 0-3.48-8.413Z" />
    </svg>
  )
}

// ── PaymentConfirmationCard ───────────────────────────────────────────────────

type PaymentConfirmationCardProps = {
  payments: OrderTrackingData['payments']
  currency: string
  t: ReturnType<typeof useTranslations<'storefront.orderTracking'>>
}

function PaymentConfirmationCard({ payments, currency, t }: PaymentConfirmationCardProps) {
  return (
    <div className="rounded-lg border border-green-500/30 bg-green-500/5 p-4 space-y-2">
      <div className="flex items-center gap-2">
        <CheckCircle2 className="h-4 w-4 text-green-600 dark:text-green-400" />
        <p className="text-sm font-semibold text-green-700 dark:text-green-400">
          {t('payment.confirmed')}
        </p>
      </div>
      {payments.map((p, idx) => {
        const methodKey = `paymentMethodLabel.${p.method}` as Parameters<typeof t>[0]
        let methodLabel: string
        try { methodLabel = t(methodKey) } catch { methodLabel = p.method }

        return (
          <div key={idx} className="flex items-center justify-between text-sm">
            <span className="text-muted-foreground">{methodLabel}</span>
            <span className="font-medium">
              {currency} ${p.amount.toFixed(2)}
            </span>
          </div>
        )
      })}
    </div>
  )
}
