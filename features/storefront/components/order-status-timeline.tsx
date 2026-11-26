'use client'

/**
 * OrderStatusTimeline
 *
 * Renders the order's OrderEvent history (ascending createdAt order) as a
 * real connecting-line timeline — like a courier tracking page: small quiet
 * waypoints for history, one larger emphasized stop for the current status.
 * Uses from/to JSON (via getOrderEventContext) to generate a context
 * subtitle for each event so the buyer understands what actually changed.
 *
 * Also appends the remaining (not-yet-reached) fulfillment stages for this
 * order's fulfillment type as faded preview rows, so the buyer always knows
 * what's coming next — unless the order was cancelled/refunded, in which
 * case the normal path no longer applies and only real history is shown.
 */

import { CheckCircle2, Undo2, XCircle } from 'lucide-react'
import { useLocale, useTranslations } from 'next-intl'

import { StorefrontText } from '@/features/storefront/components/ui/storefront-text'
import {
  FULFILLMENT_SUB_STATUS_PATH,
  ORDER_EVENT_TYPE_KEYS,
  type EventTypeKey,
} from '@/features/storefront/constants/order-events.constants'
import { STOREFRONT_MUTED_TEXT_STYLE } from '@/features/storefront/constants/storefront-ui.constants'
import type { OrderStatusTimelineProps, OrderTrackingEvent } from '@/features/storefront/types/tracking.types'
import { getOrderEventContext } from '@/features/storefront/utils/get-order-event-context'

function isKnownEventType(type: string): type is EventTypeKey {
  return (ORDER_EVENT_TYPE_KEYS as readonly string[]).includes(type)
}

type TimelineRow =
  | { kind: 'event'; event: OrderTrackingEvent; isCurrent: boolean }
  | { kind: 'upcoming'; subStatus: string }

export function OrderStatusTimeline({ events, fulfillmentType }: OrderStatusTimelineProps) {
  const t = useTranslations('storefront.orderTracking')
  const locale = useLocale()

  if (events.length === 0) return null

  const formatTime = (iso: string) =>
    new Intl.DateTimeFormat(locale, {
      day: '2-digit',
      month: 'short',
      hour: '2-digit',
      minute: '2-digit',
    }).format(new Date(iso))

  // ── Upcoming (not-yet-reached) fulfillment stages ──────────────────────────
  const hasTerminalOutcome = events.some(
    (e) => e.eventType === 'CANCELLED' || e.eventType === 'REFUNDED'
  )
  const canonicalPath =
    fulfillmentType === 'PICKUP' || fulfillmentType === 'DELIVERY'
      ? FULFILLMENT_SUB_STATUS_PATH[fulfillmentType]
      : []

  let reachedIndex = -1
  for (const event of events) {
    if (event.eventType !== 'FULFILLMENT_UPDATED') continue
    const subStatus = event.to?.subStatus as string | undefined
    if (!subStatus) continue
    const idx = (canonicalPath as readonly string[]).indexOf(subStatus)
    if (idx > reachedIndex) reachedIndex = idx
  }

  const upcomingSubStatuses = hasTerminalOutcome ? [] : canonicalPath.slice(reachedIndex + 1)

  const rows: TimelineRow[] = [
    ...events.map((event, idx) => ({
      kind: 'event' as const,
      event,
      isCurrent: idx === events.length - 1,
    })),
    ...upcomingSubStatuses.map((subStatus) => ({ kind: 'upcoming' as const, subStatus })),
  ]

  return (
    <ol className="relative">
      {rows.map((row, idx) => {
        const isLastRow = idx === rows.length - 1

        // ── Upcoming (faded preview) row ──────────────────────────────────
        if (row.kind === 'upcoming') {
          return (
            <li key={row.subStatus} className="relative flex gap-3 pb-6 opacity-40 last:pb-0">
              {!isLastRow && (
                <span
                  aria-hidden="true"
                  className="absolute left-3 w-px -translate-x-1/2"
                  style={{
                    top: '1.5rem',
                    bottom: '-0.75rem',
                    backgroundColor: 'color-mix(in srgb, var(--sf-text) 15%, transparent)',
                  }}
                />
              )}
              <div className="relative z-10 flex h-6 w-6 shrink-0 items-center justify-center">
                <span
                  className="h-2 w-2 rounded-full border"
                  style={{ borderColor: 'color-mix(in srgb, var(--sf-text) 40%, transparent)' }}
                />
              </div>
              <div className="min-w-0 flex-1 pt-0.5">
                <StorefrontText size="xs" muted className="text-sm font-medium">
                  {t(`fulfillmentSubStatus.${row.subStatus}` as Parameters<typeof t>[0])}
                </StorefrontText>
              </div>
            </li>
          )
        }

        // ── Real event row (unchanged history / current-status styling) ──
        const { event, isCurrent } = row
        const labelKey = isKnownEventType(event.eventType)
          ? (`events.${event.eventType}` as Parameters<typeof t>[0])
          : ('events.STATUS_CHANGED' as Parameters<typeof t>[0])

        const context = getOrderEventContext(event, t)

        const isCancelled = event.eventType === 'CANCELLED'
        const isRefunded = event.eventType === 'REFUNDED'
        const isNegative = isCancelled || isRefunded

        // The current status gets the emphasized dot — color and icon
        // reflect whether it's a normal stop or a terminal cancellation/
        // refund, same semantic destructive color used elsewhere.
        const currentDotStyle = isNegative
          ? { backgroundColor: 'var(--destructive)' }
          : { backgroundColor: 'var(--sf-primary)' }
        const CurrentIcon = isCancelled ? XCircle : isRefunded ? Undo2 : CheckCircle2

        return (
          <li key={event.id} className="relative flex gap-3 pb-6 last:pb-0">
            {/* Connecting line down to the next stop (real or upcoming) */}
            {!isLastRow && (
              <span
                aria-hidden="true"
                className="absolute left-3 w-px -translate-x-1/2"
                style={{
                  top: '1.5rem',
                  bottom: '-0.75rem',
                  backgroundColor: 'color-mix(in srgb, var(--sf-text) 15%, transparent)',
                }}
              />
            )}

            {/* Dot slot — fixed size so every dot (large or small) shares the same center */}
            <div className="relative z-10 flex h-6 w-6 shrink-0 items-center justify-center">
              {isCurrent ? (
                <span
                  className="relative flex h-5 w-5 items-center justify-center rounded-full"
                  style={currentDotStyle}
                >
                  <CurrentIcon className="h-3.5 w-3.5 text-white" strokeWidth={2.5} />
                  <span
                    className="absolute inset-0 rounded-full motion-safe:animate-ping"
                    style={{ ...currentDotStyle, opacity: 0.35 }}
                    aria-hidden="true"
                  />
                </span>
              ) : (
                <span
                  className="h-2 w-2 rounded-full"
                  style={{ backgroundColor: 'color-mix(in srgb, var(--sf-text) 30%, transparent)' }}
                />
              )}
            </div>

            <div className="min-w-0 flex-1 pt-0.5">
              <p
                className={isCurrent ? 'text-sm font-semibold' : 'text-sm font-medium'}
                style={{ color: isCurrent ? 'var(--sf-text)' : 'color-mix(in srgb, var(--sf-text) 75%, transparent)' }}
              >
                {t(labelKey)}
              </p>
              {context && (
                <StorefrontText size="xs" muted className="mt-0.5 text-xs">
                  {context}
                </StorefrontText>
              )}
              <time className="mt-1 block text-[11px] tabular-nums" style={STOREFRONT_MUTED_TEXT_STYLE}>
                {formatTime(event.createdAt)}
              </time>
            </div>
          </li>
        )
      })}
    </ol>
  )
}
