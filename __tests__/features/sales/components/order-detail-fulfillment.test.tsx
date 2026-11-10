/**
 * OrderDetailFulfillment — where each fulfillment's action buttons go.
 *
 * In a mixed order (physical + digital) the physical fulfillment is created
 * first and the digital one after it, so the old footer — which only acted on
 * fulfillments[0] — never offered "Revocar acceso" on the digital one
 * (agent-os/audits/sales-digital-delivery-plan.md, pendientes). With more than
 * one fulfillment each card carries its own status and buttons; with a single
 * one they stay in the outer card's footer, as before.
 */

import { afterEach, describe, expect, it } from 'bun:test';

import { cleanup, render, screen, within } from '@/__tests__/helpers/render-with-intl';
import { OrderDetailFulfillment } from '@/features/sales/components/order-detail/order-detail-fulfillment';
import type { Fulfillment } from '@/features/sales/types/order-detail.types';

const COMPLETED_AT = new Date().toISOString();

function makeFulfillment(overrides: Partial<Record<keyof Fulfillment, unknown>>): Fulfillment {
  return {
    id: 'f-1',
    orderId: 'order-1',
    type: 'PICKUP',
    status: 'PENDING',
    deliveryStatus: null,
    pickupStatus: 'IN_PREPARATION',
    digitalStatus: null,
    branchId: 'branch-1',
    branch: { id: 'branch-1', name: 'Centro' },
    address: null,
    deliveryNotes: null,
    carrier: null,
    trackingNumber: null,
    pickupNotes: null,
    downloadUrl: null,
    downloadLimit: null,
    downloadCount: 0,
    expiresAt: null,
    scheduledFor: null,
    startedAt: null,
    completedAt: null,
    cancelledAt: null,
    createdAt: COMPLETED_AT,
    updatedAt: COMPLETED_AT,
    digitalGrants: [],
    ...overrides,
  } as unknown as Fulfillment;
}

const physical = makeFulfillment({ id: 'f-physical' });
const digital = makeFulfillment({
  id: 'f-digital',
  type: 'DIGITAL',
  status: 'COMPLETED',
  pickupStatus: null,
  digitalStatus: 'AVAILABLE',
  completedAt: COMPLETED_AT,
});

function cardOf(text: string): HTMLElement {
  // The fulfillment card each title belongs to (BaseCard renders data-slot="base-card")
  const card = screen.getByText(text).closest('[data-slot="base-card"]');
  if (!card) throw new Error(`no card for ${text}`);
  return card as HTMLElement;
}

afterEach(cleanup);

describe('OrderDetailFulfillment', () => {
  it('mixed order: the digital one (second) offers "Revocar acceso" and the physical one keeps its own buttons', () => {
    render(
      <OrderDetailFulfillment
        fulfillments={[physical, digital]}
        subdomain="test"
        customerEmail="comprador@example.com"
        undoableFulfillmentIds={[]}
      />,
    );

    const digitalCard = cardOf('Digital');
    expect(within(digitalCard).getByText('Revocar acceso')).toBeTruthy();
    expect(within(digitalCard).queryByText('Listo para retirar')).toBeNull();

    const pickupCard = cardOf('Retiro en tienda');
    expect(within(pickupCard).getByText('Listo para retirar')).toBeTruthy();
    expect(within(pickupCard).getByText('Ya lo retiró')).toBeTruthy();
    expect(within(pickupCard).queryByText('Revocar acceso')).toBeNull();

    // Each card shows its own status; the outer header shows none
    expect(within(digitalCard).getByText('Completado')).toBeTruthy();
    expect(within(pickupCard).getByText('Pendiente')).toBeTruthy();
    expect(screen.getAllByText('Revocar acceso')).toHaveLength(1);
  });

  it('"Deshacer retiro/entrega" goes only on the fulfillment that can be undone', () => {
    const pickedUp = makeFulfillment({ id: 'f-picked', status: 'COMPLETED', pickupStatus: 'PICKED_UP', completedAt: COMPLETED_AT });
    render(
      <OrderDetailFulfillment
        fulfillments={[pickedUp, digital]}
        subdomain="test"
        undoableFulfillmentIds={['f-picked']}
      />,
    );

    expect(within(cardOf('Retiro en tienda')).getByText('Deshacer retiro/entrega')).toBeTruthy();
    expect(within(cardOf('Digital')).queryByText('Deshacer retiro/entrega')).toBeNull();
    expect(within(cardOf('Digital')).getByText('Revocar acceso')).toBeTruthy();
  });

  it('a single fulfillment keeps its buttons in the outer card footer', () => {
    const { container } = render(
      <OrderDetailFulfillment fulfillments={[physical]} subdomain="test" undoableFulfillmentIds={[]} />,
    );

    const footers = container.querySelectorAll('[data-slot="base-card-footer"]');
    expect(footers).toHaveLength(1);
    expect(within(footers[0] as HTMLElement).getByText('Listo para retirar')).toBeTruthy();
  });

  it('a single completed fulfillment that cannot be undone shows no footer', () => {
    const pickedUp = makeFulfillment({ id: 'f-picked', status: 'COMPLETED', pickupStatus: 'PICKED_UP', completedAt: COMPLETED_AT });
    const { container } = render(
      <OrderDetailFulfillment fulfillments={[pickedUp]} subdomain="test" undoableFulfillmentIds={[]} />,
    );

    expect(container.querySelectorAll('[data-slot="base-card-footer"]')).toHaveLength(0);
  });
});
