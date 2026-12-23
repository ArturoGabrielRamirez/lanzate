/**
 * OrderReservationCard
 *
 * The stock reservation of an online order, in the style of the other side cards: a title strip,
 * rows (state and deadline) and "Extender reserva" in the footer for whoever can update orders.
 */

import { afterEach, describe, expect, it, mock } from 'bun:test';

import { cleanup, render, screen } from '@/__tests__/helpers/render-with-intl';

mock.module('@/features/sales/actions/extend-order-reservation.action', () => ({
  extendOrderReservationAction: mock(async () => ({ hasError: false, message: 'ok' })),
}));

afterEach(cleanup);

async function renderCard(overrides: { expired?: boolean; canUpdateOrders?: boolean } = {}) {
  const { OrderReservationCard } = await import('@/features/sales/components/order-detail/order-reservation-card');
  return render(
    <OrderReservationCard
      orderId="o1"
      expiresAt="2026-11-30T14:00:00.000Z"
      expired={overrides.expired ?? false}
      canUpdateOrders={overrides.canUpdateOrders ?? true}
    />,
  );
}

describe('OrderReservationCard', () => {
  it('has the title of the strip and the state row, active', async () => {
    await renderCard();
    expect(screen.getByText('Reserva de stock')).toBeTruthy();
    expect(screen.getByText('Vigente')).toBeTruthy();
    expect(screen.queryByText('Vencida')).toBeNull();
  });

  it('says it is expired when the deadline passed', async () => {
    await renderCard({ expired: true });
    expect(screen.getByText('Vencida')).toBeTruthy();
    expect(screen.queryByText('Vigente')).toBeNull();
  });

  it('has "Extender reserva" only for whoever can update orders', async () => {
    await renderCard({ canUpdateOrders: true });
    expect(screen.getByRole('button', { name: 'Extender reserva' })).toBeTruthy();
    cleanup();
    await renderCard({ canUpdateOrders: false });
    expect(screen.queryByRole('button', { name: 'Extender reserva' })).toBeNull();
  });
});
