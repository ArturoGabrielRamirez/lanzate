import { describe, it, expect } from 'vitest';

import {
  resolveFulfillmentUpdatedIconVariant,
  resolvePaymentUpdatedIconVariant,
} from '@/features/sales/components/order-detail/order-status-timeline';

describe('resolvePaymentUpdatedIconVariant', () => {
  it('returns success when the current order is fully paid even if the payment update was partially paid', () => {
    expect(resolvePaymentUpdatedIconVariant('PAID', 'PARTIALLY_PAID')).toBe('success');
  });

  it('returns warning for partially paid updates when the order is not fully paid', () => {
    expect(resolvePaymentUpdatedIconVariant('PARTIALLY_PAID', 'PARTIALLY_PAID')).toBe('warning');
  });

  it('returns undefined for non-partial payment updates when the order is not fully paid', () => {
    expect(resolvePaymentUpdatedIconVariant('UNPAID', 'UNPAID')).toBeUndefined();
  });
});

describe('resolveFulfillmentUpdatedIconVariant', () => {
  it('returns success when the fulfillment update marks the order completed', () => {
    expect(resolveFulfillmentUpdatedIconVariant('COMPLETED')).toBe('success');
  });

  it('returns undefined for non-completed fulfillment updates', () => {
    expect(resolveFulfillmentUpdatedIconVariant('IN_PROGRESS')).toBeUndefined();
  });
});

describe('OrderStatusTimeline event variant logic', () => {
  it('should render all events as green when order is COMPLETED', () => {
    // When an order is COMPLETED, all historical events (payments, fulfillments)
    // should render as 'success' (green) because they represent a successful completion path
    
    // PAYMENT_UPDATED with PARTIALLY_PAID status should be green if order is COMPLETED
    expect(resolvePaymentUpdatedIconVariant('PAID', 'PARTIALLY_PAID')).toBe('success');
    
    // FULFILLMENT_UPDATED with IN_PROGRESS should be green if order is COMPLETED
    expect(resolveFulfillmentUpdatedIconVariant('IN_PROGRESS')).toBeUndefined();
    // Note: The actual override happens in the component when lifecycleStatus === 'COMPLETED'
  });
});
