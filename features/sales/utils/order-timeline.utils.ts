import type { FutureItem, IconVariant, OrderEventType, PastItem } from '@/features/sales/types/order-timeline.types';

const DEDUPLICATED_EVENT_TYPES = new Set<OrderEventType>([
  'FULFILLMENT_UPDATED',
  'PAYMENT_UPDATED',
]);

/**
 * For mutable event types (fulfillment status, payment status), keeps only the
 * latest event. All other event types are kept as-is.
 * Assumes events are already ordered ascending by createdAt.
 */
export function deduplicateTimelineEvents<T extends { type: string; id: string }>(
  events: T[],
): T[] {
  const latest = new Map<string, T>();
  for (const event of events) {
    if (DEDUPLICATED_EVENT_TYPES.has(event.type as OrderEventType)) {
      latest.set(event.type, event); // overwrites → last one wins
    }
  }
  return events.filter(
    (e) =>
      !DEDUPLICATED_EVENT_TYPES.has(e.type as OrderEventType) ||
      latest.get(e.type)?.id === e.id,
  );
}

/**
 * Returns synthetic past milestones derived from current order state.
 * These are used when specific event logs might be missing but the current
 * state confirms the action has occurred (e.g., from an older order).
 */
export function buildSyntheticPast(
  seenTypes: Set<string>,
  lifecycleStatus: string,
  completedAt: string | null,
  fulfillments: Array<{ type: string; status: string; completedAt: string | null }>,
): PastItem[] {
  const synthetic: PastItem[] = [];

  // Synthesize fulfillment completion if not logged but fulfillment is done
  if (!seenTypes.has('FULFILLMENT_UPDATED')) {
    const done = fulfillments.find((f) => f.status === 'COMPLETED');
    if (done) {
      const fulfillmentType = done.type as 'PICKUP' | 'DELIVERY' | 'DIGITAL';
      const typeMap = {
        PICKUP: 'FULFILLMENT_PICKUP_DONE',
        DELIVERY: 'FULFILLMENT_DELIVERY_DONE',
        DIGITAL: 'FULFILLMENT_DIGITAL_DONE',
      } as const;
      synthetic.push({
        kind: 'past',
        id: '__synth_fulfillment__',
        type: typeMap[fulfillmentType] ?? 'FULFILLMENT_UPDATED',
        labelKey: `detail.timeline.synth.FULFILLMENT_${fulfillmentType}`,
        createdAt: done.completedAt ?? completedAt ?? new Date().toISOString(),
      });
    }
  }

  // Synthesize order completion if not logged but order is COMPLETED
  if (!seenTypes.has('STATUS_CHANGED') && lifecycleStatus === 'COMPLETED') {
    synthetic.push({
      kind: 'past',
      id: '__synth_completed__',
      type: 'STATUS_CHANGED',
      labelKey: 'detail.timeline.synth.STATUS_COMPLETED',
      createdAt: completedAt ?? new Date().toISOString(),
    });
  }

  return synthetic;
}

/**
 * Returns future steps expected for the current order state.
 * Provides a "next steps" look to the timeline.
 */
export function getFutureSteps(
  seenTypes: Set<string>,
  lifecycleStatus: string,
  paymentStatus: string,
  fulfillments: Array<{ status: string }>,
): FutureItem[] {
  if (lifecycleStatus === 'COMPLETED' || lifecycleStatus === 'CANCELLED') return [];

  const steps: FutureItem[] = [];

  const paymentPending =
    (paymentStatus === 'UNPAID' && !seenTypes.has('PAYMENT_UPDATED')) ||
    paymentStatus === 'PARTIALLY_PAID'

  if (paymentPending) {
    steps.push({ kind: 'future', id: '__future_payment__', type: 'PAYMENT_UPDATED' });
  }

  const hasDoneFulfillment = fulfillments.some((f) => f.status === 'COMPLETED');
  if (!seenTypes.has('FULFILLMENT_UPDATED') && !hasDoneFulfillment) {
    steps.push({ kind: 'future', id: '__future_fulfillment__', type: 'FULFILLMENT_UPDATED' });
  }

  steps.push({ kind: 'future', id: '__future_completed__', type: 'STATUS_CHANGED' });

  return steps;
}

/**
 * Formats an ISO date string into a human-readable format for timeline events.
 */
export function formatEventDate(iso: string): string {
  return new Date(iso).toLocaleString('es-AR', {
    day: '2-digit',
    month: 'short',
    year: 'numeric',
    hour: '2-digit',
    minute: '2-digit',
  });
}

/**
 * Resolves the icon variant for a PAYMENT_UPDATED timeline event based on
 * the current payment status and the status recorded in the event payload.
 */
export function resolvePaymentUpdatedIconVariant(
  currentPaymentStatus: string,
  processedPaymentStatus?: string | null,
): IconVariant | undefined {
  if (currentPaymentStatus === 'PAID') {
    return 'success';
  }

  if (processedPaymentStatus === 'PARTIALLY_PAID') {
    return 'warning';
  }

  return undefined;
}

/**
 * Resolves the icon variant for a FULFILLMENT_UPDATED timeline event based on
 * the fulfillment status recorded in the event payload.
 */
export function resolveFulfillmentUpdatedIconVariant(
  processedFulfillmentStatus?: string | null,
): IconVariant | undefined {
  if (processedFulfillmentStatus === 'COMPLETED') {
    return 'success';
  }

  return undefined;
}
