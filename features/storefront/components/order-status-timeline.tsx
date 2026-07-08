'use client'

/**
 * OrderStatusTimeline
 *
 * Renders a vertical list of OrderEvent records in ascending createdAt order.
 * Uses from/to JSON to generate a context subtitle for each event so the buyer
 * understands what actually changed (not just "Entrega actualizada").
 */

import { useTranslations } from 'next-intl'
import { CheckCircle2, Circle } from 'lucide-react'

import { TimelineCard } from '@/features/global/components/timeline'
import { getOrderEventContext } from '@/features/storefront/utils/get-order-event-context'
import type { EventTypeKey, OrderStatusTimelineProps } from '@/features/storefront/types/tracking.types'

const EVENT_TYPE_KEYS: readonly EventTypeKey[] = [
  'CREATED',
  'STATUS_CHANGED',
  'PAYMENT_UPDATED',
  'PAYMENT_METHOD_CHANGED',
  'FULFILLMENT_UPDATED',
  'CANCELLED',
  'REFUNDED',
  'NOTE_ADDED',
]

function isKnownEventType(type: string): type is EventTypeKey {
  return EVENT_TYPE_KEYS.includes(type as EventTypeKey)
}

// ── Component ─────────────────────────────────────────────────────────────────

export function OrderStatusTimeline({ events }: OrderStatusTimelineProps) {
  const t = useTranslations('storefront.orderTracking')

  if (events.length === 0) return null

  return (
    <div className="space-y-2">
      {events.map((event, idx) => {
        const isLast = idx === events.length - 1
        const labelKey = isKnownEventType(event.eventType)
          ? (`events.${event.eventType}` as Parameters<typeof t>[0])
          : ('events.STATUS_CHANGED' as Parameters<typeof t>[0])

        const context = getOrderEventContext(event, t)

        return (
          <TimelineCard key={event.id} expandable={false} divided={false}>
            <div className="flex items-start gap-3 p-3">
              <div className="mt-0.5 shrink-0">
                {isLast ? (
                  <CheckCircle2 className="h-4 w-4 text-primary" />
                ) : (
                  <Circle className="h-4 w-4 text-muted-foreground/50" />
                )}
              </div>

              <div className="min-w-0 flex-1">
                <p className="text-sm font-medium">{t(labelKey)}</p>
                {context && (
                  <p className="mt-0.5 text-xs text-muted-foreground">{context}</p>
                )}
                <time className="mt-0.5 block text-xs text-muted-foreground">
                  {new Date(event.createdAt).toLocaleString()}
                </time>
              </div>
            </div>
          </TimelineCard>
        )
      })}
    </div>
  )
}
