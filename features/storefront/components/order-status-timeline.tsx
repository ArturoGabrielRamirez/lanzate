'use client'

/**
 * OrderStatusTimeline
 *
 * Renders a vertical list of OrderEvent records in ascending createdAt order.
 * Uses from/to JSON to generate a context subtitle for each event so the buyer
 * understands what actually changed (not just "Entrega actualizada").
 */

import { CheckCircle2, Circle } from 'lucide-react'
import { useTranslations } from 'next-intl'

import { TimelineCard } from '@/features/global/components/timeline'
import { ORDER_EVENT_TYPE_KEYS, type EventTypeKey } from '@/features/storefront/constants/order-events.constants'
import type { OrderStatusTimelineProps } from '@/features/storefront/types/tracking.types'
import { getOrderEventContext } from '@/features/storefront/utils/get-order-event-context'

function isKnownEventType(type: string): type is EventTypeKey {
  return (ORDER_EVENT_TYPE_KEYS as readonly string[]).includes(type)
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
          <TimelineCard
            key={event.id}
            expandable={false}
            divided={false}
            className="bg-[color-mix(in_srgb,var(--sf-primary)_5%,var(--sf-bg))]!"
          >
            <div className="flex items-start gap-3 p-3">
              <div className="mt-0.5 shrink-0">
                {isLast ? (
                  <CheckCircle2 className="h-4 w-4" style={{ color: 'var(--sf-primary)' }} />
                ) : (
                  <Circle
                    className="h-4 w-4"
                    style={{ color: 'color-mix(in srgb, var(--sf-text) 35%, transparent)' }}
                  />
                )}
              </div>

              <div className="min-w-0 flex-1">
                <p className="text-sm font-medium" style={{ color: 'var(--sf-text)' }}>
                  {t(labelKey)}
                </p>
                {context && (
                  <p
                    className="mt-0.5 text-xs"
                    style={{ color: 'color-mix(in srgb, var(--sf-text) 60%, transparent)' }}
                  >
                    {context}
                  </p>
                )}
                <time
                  className="mt-0.5 block text-xs"
                  style={{ color: 'color-mix(in srgb, var(--sf-text) 60%, transparent)' }}
                >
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
