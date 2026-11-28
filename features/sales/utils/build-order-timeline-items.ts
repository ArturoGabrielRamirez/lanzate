import { RESERVATION_EXPIRED_REASON } from '@/features/sales/constants/reservation-expiry.constants';
import type { OrderStatusTimelineProps } from '@/features/sales/types/order-detail.types';
import type { IconVariant, OrderEventType, TimelineItem } from '@/features/sales/types/order-timeline.types';
import { getMpPaymentIssues } from '@/features/sales/utils/mp-payment-issues';
import { getOfflineSaleInfo } from '@/features/sales/utils/offline-sale-info';
import { buildSyntheticPast, deduplicateTimelineEvents, getFutureSteps, resolveFulfillmentUpdatedIconVariant, resolvePaymentUpdatedIconVariant } from '@/features/sales/utils/order-timeline.utils';
import { getStockWarnings } from '@/features/sales/utils/stock-warnings';

type BuildOrderTimelineItemsInput = Pick<
  OrderStatusTimelineProps,
  'events' | 'lifecycleStatus' | 'paymentStatus' | 'createdAt' | 'completedAt' | 'fulfillments'
>;

/**
 * The steps of an order, in order: what already happened (from its events, with the notes that
 * deserve their own label) and what is still to come. Shared by the order's activity timeline and
 * by the progress tiles of the order detail.
 */
export function buildOrderTimelineItems({
  events,
  lifecycleStatus,
  paymentStatus,
  createdAt,
  completedAt,
  fulfillments,
}: BuildOrderTimelineItemsInput): TimelineItem[] {
  const dedupedEvents = deduplicateTimelineEvents(events);
  const seenTypes = new Set(dedupedEvents.map((e) => e.type));

  const realPast = dedupedEvents.length > 0
    ? dedupedEvents.filter((e) => e.type !== 'PAYMENT_METHOD_CHANGED').map((e) => {
      const toData = e.to as { paymentStatus?: string; fulfillmentStatus?: string; subStatus?: string | null } | null

      let iconVariantOverride: IconVariant | undefined
      let labelKey = `detail.timeline.events.${e.type}`

      // If the order is completed, all past events should be success/green
      const isOrderCompleted = lifecycleStatus === 'COMPLETED'

      // Sale charged without connection and uploaded later by the POS queue
      if (e.type === 'CREATED' && getOfflineSaleInfo([e])) {
        labelKey = 'detail.timeline.events.CREATED_OFFLINE'
      }

      // Stock notes of the sale: expired units sold, lots short (point 11)
      if (e.type === 'NOTE_ADDED' && getStockWarnings([e]).length > 0) {
        labelKey = 'detail.timeline.events.NOTE_STOCK'
      }

      // MercadoPago payment the owner has to look at: paid twice, other amount or currency (block 1)
      if (e.type === 'NOTE_ADDED' && getMpPaymentIssues([e]).length > 0) {
        labelKey = 'detail.timeline.events.NOTE_PAYMENT_ISSUE'
      }

      // Reservation deadline moved, or the order expired without payment (block 3)
      const metadata = e.metadata && typeof e.metadata === 'object' ? (e.metadata as Record<string, unknown>) : null
      if (e.type === 'NOTE_ADDED' && metadata?.reservationExtended) {
        labelKey = 'detail.timeline.events.NOTE_RESERVATION_EXTENDED'
      }
      if (e.type === 'CANCELLED' && metadata?.reasonCode === RESERVATION_EXPIRED_REASON) {
        labelKey = 'detail.timeline.events.CANCELLED_EXPIRED'
      }

      if (e.type === 'PAYMENT_UPDATED') {
        iconVariantOverride = isOrderCompleted
          ? 'success'
          : resolvePaymentUpdatedIconVariant(paymentStatus, toData?.paymentStatus)

        if (toData?.paymentStatus === 'PARTIALLY_PAID') {
          labelKey = 'detail.timeline.events.PAYMENT_PARTIAL'
        }
      }

      if (e.type === 'FULFILLMENT_UPDATED') {
        iconVariantOverride = isOrderCompleted
          ? 'success'
          : resolveFulfillmentUpdatedIconVariant(toData?.fulfillmentStatus)

        if (toData?.subStatus) {
          labelKey = `detail.timeline.events.FULFILLMENT_${toData.subStatus}`
        }
      }

      return {
        kind: 'past' as const,
        id: e.id,
        type: e.type as OrderEventType,
        labelKey,
        createdAt: e.createdAt,
        iconVariantOverride,
      }
    })
    : [
      {
        kind: 'past' as const,
        id: '__created__',
        type: 'CREATED' as const,
        labelKey: 'detail.timeline.events.CREATED',
        createdAt,
      },
    ];

  const syntheticPast = buildSyntheticPast(seenTypes, lifecycleStatus, completedAt, fulfillments);
  const futureItems = getFutureSteps(seenTypes, lifecycleStatus, paymentStatus, fulfillments);
  const allPast = [...realPast, ...syntheticPast].sort((a, b) => {
    const timeA = new Date(a.createdAt).getTime();
    const timeB = new Date(b.createdAt).getTime();

    if (timeA !== timeB) return timeA - timeB;

    // Tie-breaker: logically, CREATED should always be first
    if (a.type === 'CREATED') return -1;
    if (b.type === 'CREATED') return 1;

    return 0;
  });

  const allItems: TimelineItem[] = [...allPast, ...futureItems];

  return allItems;
}
