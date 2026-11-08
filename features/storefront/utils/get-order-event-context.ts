import type { OrderTrackingEvent } from '@/features/storefront/types/tracking.types'

import type { useTranslations } from 'next-intl'


type Translator = ReturnType<typeof useTranslations<'storefront.orderTracking'>>

/**
 * Derives a human-readable context subtitle for an order timeline event.
 * Uses from/to JSON to describe what actually changed, not just the event type.
 */
export function getOrderEventContext(event: OrderTrackingEvent, t: Translator): string | null {
  const { eventType, from, to } = event

  if (eventType === 'FULFILLMENT_UPDATED' && to) {
    const subStatus = to.subStatus as string | null
    const fulfillmentStatus = to.fulfillmentStatus as string | null

    if (subStatus) {
      const key = `fulfillmentSubStatus.${subStatus}` as Parameters<typeof t>[0]
      try { return t(key) } catch { /* unknown sub-status */ }
    }
    if (fulfillmentStatus && fulfillmentStatus !== (from?.fulfillmentStatus as string | null)) {
      const key = `fulfillmentMainStatus.${fulfillmentStatus}` as Parameters<typeof t>[0]
      try { return t(key) } catch { /* unknown status */ }
    }
  }

  if (eventType === 'PAYMENT_UPDATED' && to) {
    const ps = to.paymentStatus as string | null
    if (ps) {
      const key = `paymentStatusContext.${ps}` as Parameters<typeof t>[0]
      try { return t(key) } catch { /* unknown status */ }
    }
  }

  if (eventType === 'PAYMENT_METHOD_CHANGED' && to) {
    const method = to.method as string | null
    // A custom "Otro" method has its own name (sales-bajo-custom-method-surcharge.md)
    const label = typeof to.label === 'string' && to.label.trim() ? to.label.trim() : null
    if (label) return t('paymentMethodChangedTo', { method: label })
    if (method) {
      const methodKey = `paymentMethodLabel.${method}` as Parameters<typeof t>[0]
      try {
        return t('paymentMethodChangedTo', { method: t(methodKey) })
      } catch {
        return t('paymentMethodChangedTo', { method })
      }
    }
  }

  if (eventType === 'STATUS_CHANGED' && to) {
    const ls = to.lifecycleStatus as string | null
    if (ls) {
      const key = `lifecycleStatusContext.${ls}` as Parameters<typeof t>[0]
      try { return t(key) } catch { /* unknown status */ }
    }
  }

  return null
}
