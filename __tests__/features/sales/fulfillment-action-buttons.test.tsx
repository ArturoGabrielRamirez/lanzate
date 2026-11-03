import { render, screen } from '@testing-library/react';
import React from 'react';
import { describe, it, expect, vi } from 'vitest';

vi.mock('next-intl', () => ({
  useTranslations: () => (key: string) => {
    const translations: Record<string, string> = {
      'detail.actions.markReady': 'Mark ready for pickup',
      'detail.actions.directPickUp': 'Direct pick up',
      'detail.actions.markPickedUp': 'Mark picked up',
    };

    return translations[key] ?? key;
  },
}));

vi.mock('@/features/sales/actions/update-order-fulfillment.action', () => ({
  updateOrderFulfillmentAction: vi.fn(),
}));

import { FulfillmentActionButtons } from '@/features/sales/components/order-detail/fulfillment-action-buttons';

describe('FulfillmentActionButtons', () => {
  it('renders only the pick-up completion button when pickupStatus is READY_FOR_PICKUP', () => {
    render(
      <FulfillmentActionButtons
        orderId="order-1"
        fulfillment={{
          id: 'fulfillment-1',
          type: 'PICKUP',
          status: 'IN_PROGRESS',
          deliveryStatus: null,
          pickupStatus: 'READY_FOR_PICKUP',
          digitalStatus: null,
          completedAt: null,
        }}
        canUndoHandover={false}
      />
    );

    expect(screen.getByText('Mark picked up')).toBeDefined();
    expect(screen.queryByText('Mark ready for pickup')).toBeNull();
    expect(screen.queryByText('Direct pick up')).toBeNull();
  });
});
