/**
 * ExpiryActivationWizard Tests
 *
 * The wizard that turns expiry tracking on for a product with stock (spec 6.1):
 * - open orders: a notice first (five points, #0012 with its payment status, no names or amounts);
 * - one card per variant x branch with "Asignadas X de Y"; confirm only when every card adds up exactly
 *   with dates from today on; split / remove / same date for all; the automatic code LOT-YYYY-MM-DD;
 * - discard asks for confirmation only when something was typed;
 * - confirm sends the payload once, then toast + close + refresh + onActivated; server errors are
 *   translated with their values; STOCK_LOT_GAP_CHANGED reloads the preview and keeps the dates;
 * - notice mode: blocking gaps (and too many gaps) only warn, with no cards and no orders step.
 *
 * Both actions are mocked (the whole actions barrel), so nothing here reaches the database.
 */

import { afterEach, beforeEach, describe, expect, it, mock } from 'bun:test';

import { mockBarrelExports } from '@/__tests__/helpers/mock-barrel-exports';
import { cleanup, fireEvent, render, screen, waitFor, within } from '@/__tests__/helpers/render-with-intl';
import type { ExpiryActivationPreview, StockLotGapRow } from '@/features/product-expiry/types';
import messages from '@/messages/es.json';

const TODAY = '2026-12-01';
const activationTexts = messages.store.productExpiry.activation;

const refresh = mock(() => {});
const toastError = mock((_message: string) => {});
const toastSuccess = mock((_message: string) => {});
const toastInfo = mock((_message: string) => {});
const previewAction = mock(async (_subdomain: string, _productId: string): Promise<unknown> => ({
  hasError: false,
  message: '',
  payload: null,
}));
const activateAction = mock(async (_subdomain: string, _input: unknown): Promise<unknown> => ({
  hasError: false,
  message: '',
  payload: { lotsCreated: 2 },
}));

mock.module('@/features/global/hooks/use-mobile', () => ({ useIsMobile: () => false }));
// Everything else from next/navigation stays real; only the router is replaced to watch router.refresh()
const actualNavigation = await import('next/navigation');
mock.module('next/navigation', () => ({
  ...actualNavigation,
  useRouter: () => ({ refresh, push: () => {}, replace: () => {}, back: () => {}, forward: () => {}, prefetch: () => {} }),
}));
mock.module('sonner', () => ({
  toast: { error: toastError, success: toastSuccess, info: toastInfo, warning: () => {}, promise: () => {} },
}));
mock.module('@/features/product-expiry/actions', () =>
  mockBarrelExports('features/product-expiry/actions/index.ts', {
    getExpiryActivationPreviewAction: previewAction,
    activateExpiryWithLotsAction: activateAction,
  }),
);

const { ExpiryActivationWizard } = await import('@/features/product-expiry/components/expiry-activation-wizard');

function gap(overrides: Partial<StockLotGapRow> = {}): StockLotGapRow {
  return {
    productId: 'p1',
    variantId: 'v1',
    branchId: 'b1',
    branchName: 'Centro',
    variantLabel: 'Entera',
    stock: 10,
    lots: 0,
    ...overrides,
  };
}

const GAP_A = gap();
const GAP_B = gap({ variantId: 'v2', variantLabel: 'Mediana', stock: 6 });

function makePreview(overrides: Partial<ExpiryActivationPreview> = {}): ExpiryActivationPreview {
  return {
    alreadyTracking: false,
    gaps: [GAP_A, GAP_B],
    blockingGaps: [],
    tooManyGaps: false,
    openOrders: null,
    canActivateDirect: true,
    canDeclareLots: true,
    today: TODAY,
    ...overrides,
  };
}

function reloadResult(preview: ExpiryActivationPreview) {
  return { hasError: false, message: '', payload: preview };
}

function renderWizard(preview: ExpiryActivationPreview, extra: { onActivated?: () => void } = {}) {
  const onOpenChange = mock((_open: boolean) => {});
  const props = { subdomain: 'shop', productId: 'p1', onOpenChange, ...extra };
  const view = render(<ExpiryActivationWizard open preview={preview} {...props} />);
  return {
    onOpenChange,
    ...view,
    rerenderWith: (open: boolean, nextPreview: ExpiryActivationPreview = preview) =>
      view.rerender(<ExpiryActivationWizard open={open} preview={nextPreview} {...props} />),
  };
}

const confirmName = (count: number) => (count === 1 ? 'Activar y crear 1 lote' : `Activar y crear ${count} lotes`);
const confirmButton = (count: number) => screen.getByRole('button', { name: confirmName(count) });
const dateInputs = () => screen.getAllByLabelText('Fecha de vencimiento') as HTMLInputElement[];
const codeInputs = () => screen.getAllByLabelText('Código de lote') as HTMLInputElement[];
const quantityInputs = () => screen.getAllByRole('textbox', { name: 'Unidades' }) as HTMLInputElement[];
const cards = () => screen.queryAllByTestId('expiry-activation-gap-card');
const splitButtons = () => screen.getAllByRole('button', { name: activationTexts.splitLot });
const removeButtons = () => screen.queryAllByRole('button', { name: new RegExp(`^${activationTexts.removeLot}`) });

function setDate(index: number, value: string) {
  fireEvent.change(dateInputs()[index], { target: { value } });
}

function setQuantity(index: number, value: string) {
  const input = quantityInputs()[index];
  fireEvent.change(input, { target: { value } });
  fireEvent.blur(input);
}

/** Dates on every lot of the default two cards (one lot each). */
function fillBothDates(first = '2026-12-10', second = '2026-12-20') {
  setDate(0, first);
  setDate(1, second);
}

beforeEach(() => {
  for (const fn of [refresh, toastError, toastSuccess, toastInfo, previewAction, activateAction]) fn.mockClear();
  activateAction.mockImplementation(async () => ({ hasError: false, message: '', payload: { lotsCreated: 2 } }));
});
afterEach(cleanup);

describe('ExpiryActivationWizard: orders step', () => {
  const openOrders = {
    count: 8,
    reservedUnits: 3,
    orders: [
      { saleNumber: 12, paymentStatus: 'PAID' as const },
      { saleNumber: 7, paymentStatus: 'UNPAID' as const },
      { saleNumber: 5, paymentStatus: 'PARTIALLY_PAID' as const },
      { saleNumber: 4, paymentStatus: 'UNPAID' as const },
      { saleNumber: 3, paymentStatus: 'PAID' as const },
    ],
  };

  it('with open orders the notice comes first, with no cards behind it', () => {
    renderWizard(makePreview({ openOrders }));

    expect(screen.getByRole('heading', { name: activationTexts.ordersTitle })).toBeDefined();
    expect(screen.getByRole('button', { name: activationTexts.ordersContinue })).toBeDefined();
    expect(cards()).toHaveLength(0);
    expect(screen.queryByRole('button', { name: confirmName(2) })).toBeNull();
  });

  it('shows the five points of the decision', () => {
    renderWizard(makePreview({ openOrders }));

    const points = screen.getAllByRole('listitem');
    expect(points).toHaveLength(5);
    expect(points[0].textContent).toBe(activationTexts.ordersPoint1);
    expect(points[1].textContent).toBe(activationTexts.ordersPoint2);
    expect(points[2].textContent).toBe(activationTexts.ordersPoint3);
    expect(points[3].textContent).toBe(activationTexts.ordersPoint4);
    // The fifth point (already paid orders that are cancelled or refunded later): checked by its content,
    // not by the name of the section it points to (not decided yet)
    expect(points[4].textContent).toContain('devuelven sus unidades como stock sin lote');
    expect(points[4].textContent).toContain('cancelen o reembolsen');
  });

  it('shows the number with leading zeros and its payment status, and how many more there are', () => {
    renderWizard(makePreview({ openOrders }));

    expect(screen.getByText('#0012')).toBeDefined();
    expect(screen.getByText('#0007')).toBeDefined();
    expect(screen.getByText('#0003')).toBeDefined();
    expect(screen.getAllByText(messages.orders.paymentStatus.PAID)).toHaveLength(2);
    expect(screen.getAllByText(messages.orders.paymentStatus.UNPAID)).toHaveLength(2);
    expect(screen.getByText(messages.orders.paymentStatus.PARTIALLY_PAID)).toBeDefined();
    // 8 orders, 5 listed
    expect(screen.getByText('y 3 pedidos más')).toBeDefined();
    expect(screen.getByText(/Hay 8 pedidos abiertos con este producto/)).toBeDefined();
    expect(screen.getByText(/3 unidades están reservadas hoy/)).toBeDefined();
  });

  it('has no client names or amounts (only numbers and states)', () => {
    renderWizard(makePreview({ openOrders }));

    const text = document.body.textContent ?? '';
    expect(text).not.toContain('$');
    expect(text).not.toMatch(/\d+[.,]\d{2}\b/);
  });

  it('with one order and none reserved it uses the singular and skips the reserved line', () => {
    renderWizard(makePreview({ openOrders: { count: 1, reservedUnits: 0, orders: [{ saleNumber: 1, paymentStatus: 'PAID' }] } }));

    expect(screen.getByText(/Hay 1 pedido abierto con este producto/)).toBeDefined();
    expect(screen.queryByText(/están reservadas|está reservada/)).toBeNull();
    expect(screen.queryByText(/más$/)).toBeNull();
  });

  it('"Entendido, continuar" shows the cards (and the way back to the notice)', () => {
    renderWizard(makePreview({ openOrders }));

    fireEvent.click(screen.getByRole('button', { name: activationTexts.ordersContinue }));

    expect(cards()).toHaveLength(2);
    expect(screen.getByRole('heading', { name: activationTexts.title })).toBeDefined();
    expect(screen.queryByText('#0012')).toBeNull();

    fireEvent.click(screen.getByRole('button', { name: 'Atrás' }));
    expect(screen.getByText('#0012')).toBeDefined();
    expect(cards()).toHaveLength(0);
  });

  it('"Cancelar" in the notice closes without moving on and without asking', () => {
    const { onOpenChange } = renderWizard(makePreview({ openOrders }));

    fireEvent.click(screen.getByRole('button', { name: 'Cancelar' }));

    expect(onOpenChange).toHaveBeenCalledWith(false);
    expect(screen.queryByText(activationTexts.discardTitle)).toBeNull();
    expect(activateAction).not.toHaveBeenCalled();
  });

  it('without open orders it goes straight to the cards, with no way back', () => {
    renderWizard(makePreview({ openOrders: null }));

    expect(cards()).toHaveLength(2);
    expect(screen.queryByRole('button', { name: activationTexts.ordersContinue })).toBeNull();
    expect(screen.queryByRole('button', { name: 'Atrás' })).toBeNull();
  });

  it('with zero open orders (not null) it also goes straight to the cards', () => {
    renderWizard(makePreview({ openOrders: { count: 0, reservedUnits: 0, orders: [] } }));

    expect(cards()).toHaveLength(2);
  });
});

describe('ExpiryActivationWizard: cards and counter', () => {
  it('one card per variant x branch, titled with its target and its units without a lot', () => {
    const otherBranch = gap({ branchId: 'b2', branchName: 'Norte', stock: 4 });
    renderWizard(makePreview({ gaps: [GAP_A, GAP_B, otherBranch] }));

    expect(cards()).toHaveLength(3);
    expect(screen.getByText('Entera · Centro')).toBeDefined();
    expect(screen.getByText('Mediana · Centro')).toBeDefined();
    expect(screen.getByText('Entera · Norte')).toBeDefined();
    expect(screen.getByText('Sin lote: 10')).toBeDefined();
    expect(screen.getByText('Sin lote: 6')).toBeDefined();
    expect(screen.getByText('Sin lote: 4')).toBeDefined();
  });

  it('a product with one variant shows just the branch as the title', () => {
    renderWizard(makePreview({ gaps: [gap({ variantLabel: null })] }));

    expect(within(cards()[0]).getByText('Centro')).toBeDefined();
  });

  it('starts with every card holding one lot with all its units but no date: "Asignadas 10 de 10" waiting for the date', () => {
    renderWizard(makePreview());

    const [first, second] = cards();
    expect(within(first).getByText(/Asignadas 10 de 10/)).toBeDefined();
    expect(within(first).getByText(/falta la fecha de algún lote/)).toBeDefined();
    expect(within(second).getByText(/Asignadas 6 de 6/)).toBeDefined();
    expect(quantityInputs().map((input) => input.value)).toEqual(['10', '6']);
    expect(dateInputs().map((input) => input.value)).toEqual(['', '']);
  });

  it('only the units that are still missing are asked when the variant already has lots', () => {
    renderWizard(makePreview({ gaps: [gap({ stock: 10, lots: 4 })] }));

    expect(screen.getByText('Sin lote: 6')).toBeDefined();
    expect(screen.getByText(/Asignadas 6 de 6/)).toBeDefined();
  });

  it('the date field refuses dates before today (min = today from the server)', () => {
    renderWizard(makePreview());

    for (const input of dateInputs()) expect(input.min).toBe(TODAY);
  });

  it('the counter follows the quantities: missing and exceeded units', () => {
    renderWizard(makePreview());

    setQuantity(0, '4');
    expect(within(cards()[0]).getByText(/Asignadas 4 de 10/)).toBeDefined();
    expect(within(cards()[0]).getByText(/faltan 6 unidades/)).toBeDefined();
  });

  it('a single missing unit is singular', () => {
    renderWizard(makePreview());

    setQuantity(0, '9');
    expect(within(cards()[0]).getByText(/faltan 1 unidad(?!es)/)).toBeDefined();
  });
});

describe('ExpiryActivationWizard: confirm button', () => {
  it('is disabled until every card adds up and every lot has a date', () => {
    renderWizard(makePreview());

    expect((confirmButton(2) as HTMLButtonElement).disabled).toBe(true);

    setDate(0, '2026-12-10');
    expect((confirmButton(2) as HTMLButtonElement).disabled).toBe(true);

    setDate(1, '2026-12-20');
    expect((confirmButton(2) as HTMLButtonElement).disabled).toBe(false);
  });

  it('a card that adds up with a date says "completo"', () => {
    renderWizard(makePreview());

    setDate(0, '2026-12-10');
    expect(within(cards()[0]).getByText(/completo/)).toBeDefined();
    expect(within(cards()[1]).queryByText(/completo/)).toBeNull();
  });

  it('is disabled when a card does not add up, even with all the dates', () => {
    renderWizard(makePreview());
    fillBothDates();

    setQuantity(0, '9');

    expect((confirmButton(2) as HTMLButtonElement).disabled).toBe(true);
    expect(within(cards()[0]).getByText(/faltan 1 unidad/)).toBeDefined();
  });

  it('is disabled when a card adds up to more than its stock', () => {
    renderWizard(makePreview());
    fillBothDates();

    // The field itself caps at the stock, so exceed it with a second lot
    fireEvent.click(splitButtons()[0]);
    setQuantity(1, '3');

    expect((confirmButton(3) as HTMLButtonElement).disabled).toBe(true);
    expect(within(cards()[0]).getByText(/sobran 3 unidades/)).toBeDefined();
  });

  it('is disabled with an empty quantity', () => {
    renderWizard(makePreview());
    fillBothDates();

    setQuantity(0, '');

    expect((confirmButton(2) as HTMLButtonElement).disabled).toBe(true);
  });

  it('a date in the past shows the error and keeps it disabled', () => {
    renderWizard(makePreview());
    fillBothDates();

    setDate(0, '2026-11-30');

    expect(screen.getByText(messages.errors.productExpiry.initialLotDateInPast)).toBeDefined();
    expect((confirmButton(2) as HTMLButtonElement).disabled).toBe(true);
  });

  it('today itself is a valid date', () => {
    renderWizard(makePreview());
    fillBothDates(TODAY, TODAY);

    expect(screen.queryByText(messages.errors.productExpiry.initialLotDateInPast)).toBeNull();
    expect((confirmButton(2) as HTMLButtonElement).disabled).toBe(false);
  });

  it('counts the lots in its label (singular with one card)', () => {
    renderWizard(makePreview({ gaps: [GAP_A] }));

    expect(confirmButton(1)).toBeDefined();
  });
});

describe('ExpiryActivationWizard: split and remove', () => {
  it('"Dividir" pre-fills the new lot with what is missing', () => {
    renderWizard(makePreview());

    setQuantity(0, '4');
    fireEvent.click(splitButtons()[0]);

    // card 1: 4 and 6; card 2: 6
    expect(quantityInputs().map((input) => input.value)).toEqual(['4', '6', '6']);
    expect(within(cards()[0]).getByText(/Asignadas 10 de 10/)).toBeDefined();
    expect(confirmButton(3)).toBeDefined();
  });

  it('with everything assigned, "Dividir" adds a lot with an empty quantity that has to be completed', () => {
    renderWizard(makePreview());
    fillBothDates();

    fireEvent.click(splitButtons()[0]);

    expect(quantityInputs().map((input) => input.value)).toEqual(['10', '', '6']);
    expect((confirmButton(3) as HTMLButtonElement).disabled).toBe(true);
  });

  it('"Quitar" appears only with more than one lot and never leaves a card with none', () => {
    renderWizard(makePreview());

    expect(removeButtons()).toHaveLength(0);

    fireEvent.click(splitButtons()[0]);
    const remove = removeButtons();
    expect(remove).toHaveLength(2);
    // Each one names the card it belongs to
    expect(remove[0].getAttribute('aria-label')).toBe('Quitar · Entera · Centro');

    fireEvent.click(remove[0]);
    expect(within(cards()[0]).getAllByRole('textbox', { name: 'Unidades' })).toHaveLength(1);
    expect(removeButtons()).toHaveLength(0);
  });

  it('removing a lot brings its units back to "faltan"', () => {
    renderWizard(makePreview());
    setQuantity(0, '4');
    fireEvent.click(splitButtons()[0]);

    fireEvent.click(removeButtons()[1]);

    expect(within(cards()[0]).getByText(/Asignadas 4 de 10/)).toBeDefined();
  });

  it('"Dividir" stops at 50 lots per card', () => {
    renderWizard(makePreview({ gaps: [gap({ stock: 100 })] }));

    for (let i = 0; i < 49; i++) fireEvent.click(splitButtons()[0]);
    expect(quantityInputs()).toHaveLength(50);
    expect((splitButtons()[0] as HTMLButtonElement).disabled).toBe(true);
  });
});

describe('ExpiryActivationWizard: same date for all', () => {
  it('copies the date only to the lots that have none', () => {
    renderWizard(makePreview());
    setDate(1, '2026-12-20');

    fireEvent.change(screen.getByLabelText(activationTexts.sameDateForAll), { target: { value: '2026-12-15' } });
    fireEvent.click(screen.getByRole('button', { name: activationTexts.applyDate }));

    expect(dateInputs().map((input) => input.value)).toEqual(['2026-12-15', '2026-12-20']);
    expect(codeInputs().map((input) => input.value)).toEqual(['LOT-2026-12-15', 'LOT-2026-12-20']);
    expect((confirmButton(2) as HTMLButtonElement).disabled).toBe(false);
  });

  it('is disabled while there is no date', () => {
    renderWizard(makePreview());

    expect((screen.getByRole('button', { name: activationTexts.applyDate }) as HTMLButtonElement).disabled).toBe(true);
  });

  it('a past date shows the error and cannot be applied', () => {
    renderWizard(makePreview());

    fireEvent.change(screen.getByLabelText(activationTexts.sameDateForAll), { target: { value: '2026-11-15' } });

    expect(screen.getByText(activationTexts.sameDatePast)).toBeDefined();
    expect((screen.getByRole('button', { name: activationTexts.applyDate }) as HTMLButtonElement).disabled).toBe(true);
    expect(dateInputs().map((input) => input.value)).toEqual(['', '']);
  });

  it('the error goes away when the date is fixed', () => {
    renderWizard(makePreview());
    const field = screen.getByLabelText(activationTexts.sameDateForAll);

    fireEvent.change(field, { target: { value: '2026-11-15' } });
    fireEvent.change(field, { target: { value: TODAY } });

    expect(screen.queryByText(activationTexts.sameDatePast)).toBeNull();
    expect((screen.getByRole('button', { name: activationTexts.applyDate }) as HTMLButtonElement).disabled).toBe(false);
  });
});

describe('ExpiryActivationWizard: automatic batch code', () => {
  it('follows the date while nobody edits it', () => {
    renderWizard(makePreview({ gaps: [GAP_A] }));

    expect(codeInputs()[0].value).toBe('');
    setDate(0, '2026-12-31');
    expect(codeInputs()[0].value).toBe('LOT-2026-12-31');
    setDate(0, '2027-01-05');
    expect(codeInputs()[0].value).toBe('LOT-2027-01-05');
  });

  it('stops following once it is edited by hand', () => {
    renderWizard(makePreview({ gaps: [GAP_A] }));
    setDate(0, '2026-12-31');

    fireEvent.change(codeInputs()[0], { target: { value: 'MI-LOTE' } });
    setDate(0, '2027-01-05');

    expect(codeInputs()[0].value).toBe('MI-LOTE');
  });

  it('erasing it hands it back to the date', () => {
    renderWizard(makePreview({ gaps: [GAP_A] }));
    setDate(0, '2026-12-31');
    fireEvent.change(codeInputs()[0], { target: { value: 'MI-LOTE' } });

    fireEvent.change(codeInputs()[0], { target: { value: '' } });
    setDate(0, '2027-02-01');

    expect(codeInputs()[0].value).toBe('LOT-2027-02-01');
  });
});

describe('ExpiryActivationWizard: discarding', () => {
  it('without anything typed it closes directly', () => {
    const { onOpenChange } = renderWizard(makePreview());

    fireEvent.click(screen.getByRole('button', { name: 'Cancelar' }));

    expect(onOpenChange).toHaveBeenCalledWith(false);
    expect(screen.queryByText(activationTexts.discardTitle)).toBeNull();
  });

  it('with data it asks first, and "Seguir cargando" keeps everything', async () => {
    const { onOpenChange } = renderWizard(makePreview());
    setDate(0, '2026-12-10');

    fireEvent.click(screen.getByRole('button', { name: 'Cancelar' }));

    expect(await screen.findByText(activationTexts.discardTitle)).toBeDefined();
    expect(onOpenChange).not.toHaveBeenCalled();

    fireEvent.click(screen.getByRole('button', { name: activationTexts.discardKeep }));
    await waitFor(() => expect(screen.queryByText(activationTexts.discardTitle)).toBeNull());
    expect(onOpenChange).not.toHaveBeenCalled();
    expect(dateInputs()[0].value).toBe('2026-12-10');
  });

  it('"Descartar" closes the wizard', async () => {
    const { onOpenChange } = renderWizard(makePreview());
    setDate(0, '2026-12-10');
    fireEvent.click(screen.getByRole('button', { name: 'Cancelar' }));
    await screen.findByText(activationTexts.discardTitle);

    fireEvent.click(screen.getByRole('button', { name: activationTexts.discardConfirm }));

    expect(onOpenChange).toHaveBeenCalledWith(false);
    expect(activateAction).not.toHaveBeenCalled();
  });

  it('splitting a lot counts as data too', async () => {
    renderWizard(makePreview());
    fireEvent.click(splitButtons()[0]);

    fireEvent.click(screen.getByRole('button', { name: 'Cancelar' }));

    expect(await screen.findByText(activationTexts.discardTitle)).toBeDefined();
  });

  it('the X of the dialog asks too', async () => {
    renderWizard(makePreview());
    setDate(0, '2026-12-10');

    fireEvent.click(screen.getByRole('button', { name: 'Close' }));

    expect(await screen.findByText(activationTexts.discardTitle)).toBeDefined();
  });
});

describe('ExpiryActivationWizard: confirming', () => {
  it('sends the product, the gaps it saw and the lots with YYYY-MM-DD dates', async () => {
    const { onOpenChange } = renderWizard(makePreview({ gaps: [gap({ stock: 10, lots: 4 }), GAP_B] }));
    // Entera needs 6: split 2 + 4 with the second one with a code of its own
    setQuantity(0, '2');
    fireEvent.click(splitButtons()[0]);
    setDate(0, '2026-12-10');
    setDate(1, '2026-12-11');
    fireEvent.change(codeInputs()[1], { target: { value: 'SEGUNDO' } });
    setDate(2, '2026-12-20');

    fireEvent.click(confirmButton(3));

    await waitFor(() => expect(activateAction).toHaveBeenCalledTimes(1));
    expect(activateAction).toHaveBeenCalledWith('shop', {
      productId: 'p1',
      expectedGaps: [
        { variantId: 'v1', branchId: 'b1', stock: 10, lots: 4 },
        { variantId: 'v2', branchId: 'b1', stock: 6, lots: 0 },
      ],
      lots: [
        { variantId: 'v1', branchId: 'b1', quantity: 2, expiryDate: '2026-12-10', batchCode: 'LOT-2026-12-10' },
        { variantId: 'v1', branchId: 'b1', quantity: 4, expiryDate: '2026-12-11', batchCode: 'SEGUNDO' },
        { variantId: 'v2', branchId: 'b1', quantity: 6, expiryDate: '2026-12-20', batchCode: 'LOT-2026-12-20' },
      ],
    });
    await waitFor(() => expect(onOpenChange).toHaveBeenCalledWith(false));
  });

  it('a double click sends it once', async () => {
    let finish: (value: unknown) => void = () => {};
    activateAction.mockImplementation(() => new Promise((resolve) => (finish = resolve)));
    renderWizard(makePreview());
    fillBothDates();

    const button = confirmButton(2);
    fireEvent.click(button);
    fireEvent.click(button);
    fireEvent.click(button);

    expect(activateAction).toHaveBeenCalledTimes(1);
    finish({ hasError: false, message: '', payload: { lotsCreated: 2 } });
    await waitFor(() => expect(toastSuccess).toHaveBeenCalledTimes(1));
    expect(activateAction).toHaveBeenCalledTimes(1);
  });

  it('while it is sending, the fields and the cancel button are blocked and the dialog does not close', async () => {
    let finish: (value: unknown) => void = () => {};
    activateAction.mockImplementation(() => new Promise((resolve) => (finish = resolve)));
    const { onOpenChange } = renderWizard(makePreview());
    fillBothDates();

    fireEvent.click(confirmButton(2));

    await waitFor(() => expect((dateInputs()[0] as HTMLInputElement).disabled).toBe(true));
    expect((screen.getByRole('button', { name: 'Cancelar' }) as HTMLButtonElement).disabled).toBe(true);
    fireEvent.click(screen.getByRole('button', { name: 'Close' }));
    expect(onOpenChange).not.toHaveBeenCalled();

    finish({ hasError: false, message: '', payload: { lotsCreated: 2 } });
    await waitFor(() => expect(onOpenChange).toHaveBeenCalledWith(false));
  });

  it('does not send anything while it is not valid', () => {
    renderWizard(makePreview());

    fireEvent.click(confirmButton(2));

    expect(activateAction).not.toHaveBeenCalled();
  });

  it('success: toast with the number of lots, close, refresh and onActivated', async () => {
    const onActivated = mock(() => {});
    const { onOpenChange } = renderWizard(makePreview(), { onActivated });
    fillBothDates();

    fireEvent.click(confirmButton(2));

    await waitFor(() => expect(onOpenChange).toHaveBeenCalledWith(false));
    expect(toastSuccess).toHaveBeenCalledTimes(1);
    expect(toastSuccess.mock.calls[0][0]).toBe('Control de vencimientos activado. Se crearon 2 lotes.');
    expect(refresh).toHaveBeenCalledTimes(1);
    expect(onActivated).toHaveBeenCalledTimes(1);
    expect(toastError).not.toHaveBeenCalled();
  });

  it('success without onActivated works the same', async () => {
    const { onOpenChange } = renderWizard(makePreview());
    fillBothDates();

    fireEvent.click(confirmButton(2));

    await waitFor(() => expect(onOpenChange).toHaveBeenCalledWith(false));
    expect(refresh).toHaveBeenCalledTimes(1);
  });

  it('a server error is translated with its values and keeps the wizard open with what was typed', async () => {
    activateAction.mockImplementation(async () => ({
      hasError: true,
      message: 'errors.productExpiry.initialLotsSumMismatch',
      messageValues: { expected: 10, received: 9 },
      payload: null,
    }));
    const { onOpenChange } = renderWizard(makePreview());
    fillBothDates();

    fireEvent.click(confirmButton(2));

    await waitFor(() => expect(toastError).toHaveBeenCalledTimes(1));
    expect(toastError.mock.calls[0][0]).toBe(
      'Los lotes cargados no coinciden con el stock sin lote: tendrían que sumar 10 y suman 9.',
    );
    expect(onOpenChange).not.toHaveBeenCalled();
    expect(refresh).not.toHaveBeenCalled();
    expect(toastSuccess).not.toHaveBeenCalled();
    expect(dateInputs().map((input) => input.value)).toEqual(['2026-12-10', '2026-12-20']);
    await waitFor(() => expect((confirmButton(2) as HTMLButtonElement).disabled).toBe(false));
  });

  it('too many lots per combination is translated with {max}', async () => {
    activateAction.mockImplementation(async () => ({
      hasError: true,
      message: 'errors.productExpiry.initialLotsTooManyPerGap',
      messageValues: { max: 50 },
      payload: null,
    }));
    renderWizard(makePreview());
    fillBothDates();

    fireEvent.click(confirmButton(2));

    await waitFor(() => expect(toastError).toHaveBeenCalledTimes(1));
    expect(toastError.mock.calls[0][0]).toContain('hasta 50 lotes');
  });

  it('a failure without a key shows the generic message', async () => {
    activateAction.mockImplementation(async () => ({ hasError: true, message: '', payload: null }));
    renderWizard(makePreview());
    fillBothDates();

    fireEvent.click(confirmButton(2));

    await waitFor(() => expect(toastError).toHaveBeenCalledTimes(1));
    expect(toastError.mock.calls[0][0]).toBe(messages.errors.productExpiry.actionFailed);
  });

  it('PRODUCT_ALREADY_TRACKING_EXPIRY (another tab did it): says so, closes and refreshes', async () => {
    activateAction.mockImplementation(async () => ({
      hasError: true,
      message: 'errors.productExpiry.productAlreadyTrackingExpiry',
      payload: null,
    }));
    const { onOpenChange } = renderWizard(makePreview());
    fillBothDates();

    fireEvent.click(confirmButton(2));

    await waitFor(() => expect(onOpenChange).toHaveBeenCalledWith(false));
    expect(toastError).toHaveBeenCalledTimes(1);
    expect(refresh).toHaveBeenCalledTimes(1);
  });
});

describe('ExpiryActivationWizard: the stock changed while loading the lots', () => {
  const stockChanged = { hasError: true, message: 'errors.productExpiry.stockLotGapChanged', payload: null };

  it('reloads the preview, keeps the dates and shows the notice', async () => {
    activateAction.mockImplementation(async () => stockChanged);
    previewAction.mockImplementation(async () => reloadResult(makePreview({ gaps: [GAP_A, GAP_B] })));
    renderWizard(makePreview());
    fillBothDates();

    fireEvent.click(confirmButton(2));

    expect(await screen.findByText(activationTexts.gapChangedNotice)).toBeDefined();
    expect(previewAction).toHaveBeenCalledWith('shop', 'p1');
    expect(toastError).not.toHaveBeenCalled();
    expect(dateInputs().map((input) => input.value)).toEqual(['2026-12-10', '2026-12-20']);
    expect(codeInputs().map((input) => input.value)).toEqual(['LOT-2026-12-10', 'LOT-2026-12-20']);
  });

  it('a card whose stock changed gets the new amount and keeps its first date; the others stay as they were', async () => {
    activateAction.mockImplementation(async () => stockChanged);
    const sold = gap({ stock: 7 });
    previewAction.mockImplementation(async () => reloadResult(makePreview({ gaps: [sold, GAP_B] })));
    renderWizard(makePreview());
    fillBothDates();
    // Entera was split in two before the sale: the second lot is dropped when the sum no longer matches
    setQuantity(0, '6');
    fireEvent.click(splitButtons()[0]);
    setDate(1, '2026-12-12');

    fireEvent.click(confirmButton(3));

    expect(await screen.findByText(activationTexts.gapChangedNotice)).toBeDefined();
    expect(quantityInputs().map((input) => input.value)).toEqual(['7', '6']);
    expect(dateInputs().map((input) => input.value)).toEqual(['2026-12-10', '2026-12-20']);
    expect(within(cards()[0]).getByText(/Asignadas 7 de 7/)).toBeDefined();
  });

  it('after the reload it can be confirmed again with the new expected stock', async () => {
    activateAction.mockImplementationOnce(async () => stockChanged);
    previewAction.mockImplementation(async () => reloadResult(makePreview({ gaps: [gap({ stock: 7 }), GAP_B] })));
    renderWizard(makePreview());
    fillBothDates();
    fireEvent.click(confirmButton(2));
    await screen.findByText(activationTexts.gapChangedNotice);

    await waitFor(() => expect((confirmButton(2) as HTMLButtonElement).disabled).toBe(false));
    fireEvent.click(confirmButton(2));

    await waitFor(() => expect(activateAction).toHaveBeenCalledTimes(2));
    const secondCall = activateAction.mock.calls[1][1] as { expectedGaps: { stock: number }[]; lots: { quantity: number }[] };
    expect(secondCall.expectedGaps.map((expected) => expected.stock)).toEqual([7, 6]);
    expect(secondCall.lots.map((lot) => lot.quantity)).toEqual([7, 6]);
  });

  it('if the reload brings no gaps left it warns, closes and refreshes (it does not activate by itself)', async () => {
    activateAction.mockImplementation(async () => stockChanged);
    previewAction.mockImplementation(async () => reloadResult(makePreview({ gaps: [] })));
    const { onOpenChange } = renderWizard(makePreview());
    fillBothDates();

    fireEvent.click(confirmButton(2));

    await waitFor(() => expect(onOpenChange).toHaveBeenCalledWith(false));
    expect(toastInfo).toHaveBeenCalledWith(activationTexts.gapsClearedNotice);
    expect(refresh).toHaveBeenCalledTimes(1);
    expect(activateAction).toHaveBeenCalledTimes(1);
  });

  it('if the reload says the product already tracks expiry, it closes and refreshes', async () => {
    activateAction.mockImplementation(async () => stockChanged);
    previewAction.mockImplementation(async () => reloadResult(makePreview({ alreadyTracking: true, gaps: [] })));
    const { onOpenChange } = renderWizard(makePreview());
    fillBothDates();

    fireEvent.click(confirmButton(2));

    await waitFor(() => expect(onOpenChange).toHaveBeenCalledWith(false));
    expect(refresh).toHaveBeenCalledTimes(1);
  });

  it('if the reload fails it shows the error and leaves the wizard as it was', async () => {
    activateAction.mockImplementation(async () => stockChanged);
    previewAction.mockImplementation(async () => ({ hasError: true, message: 'errors.productExpiry.actionFailed', payload: null }));
    const { onOpenChange } = renderWizard(makePreview());
    fillBothDates();

    fireEvent.click(confirmButton(2));

    await waitFor(() => expect(toastError).toHaveBeenCalledTimes(1));
    expect(onOpenChange).not.toHaveBeenCalled();
    expect(screen.queryByText(activationTexts.gapChangedNotice)).toBeNull();
    expect(dateInputs().map((input) => input.value)).toEqual(['2026-12-10', '2026-12-20']);
  });

  it('if the reload now has blocking gaps it switches to notice mode', async () => {
    activateAction.mockImplementation(async () => stockChanged);
    const blocking = { ...gap({ stock: -1 }), cause: 'STOCK_NOT_POSITIVE' as const };
    previewAction.mockImplementation(async () =>
      reloadResult(makePreview({ gaps: [GAP_B], blockingGaps: [blocking] })),
    );
    renderWizard(makePreview());
    fillBothDates();

    fireEvent.click(confirmButton(2));

    expect(await screen.findByRole('heading', { name: activationTexts.blockedTitle })).toBeDefined();
    expect(cards()).toHaveLength(0);
  });
});

describe('ExpiryActivationWizard: reopening', () => {
  it('starts from scratch: what was typed before is gone', () => {
    const preview = makePreview();
    const { rerenderWith } = renderWizard(preview);
    fillBothDates();
    fireEvent.click(splitButtons()[0]);
    expect(quantityInputs()).toHaveLength(3);

    rerenderWith(false);
    rerenderWith(true);

    expect(quantityInputs()).toHaveLength(2);
    expect(dateInputs().map((input) => input.value)).toEqual(['', '']);
    expect(codeInputs().map((input) => input.value)).toEqual(['', '']);
  });

  it('starts at the orders notice again', () => {
    const preview = makePreview({
      openOrders: { count: 1, reservedUnits: 0, orders: [{ saleNumber: 12, paymentStatus: 'PAID' }] },
    });
    const { rerenderWith } = renderWizard(preview);
    fireEvent.click(screen.getByRole('button', { name: activationTexts.ordersContinue }));
    expect(cards()).toHaveLength(2);

    rerenderWith(false);
    rerenderWith(true);

    expect(cards()).toHaveLength(0);
    expect(screen.getByText('#0012')).toBeDefined();
  });

  it('takes the preview it is given when it opens, not the one of the first time', () => {
    const { rerenderWith } = renderWizard(makePreview());
    expect(screen.getByText('Sin lote: 10')).toBeDefined();

    rerenderWith(false, makePreview({ gaps: [gap({ stock: 3 })] }));
    rerenderWith(true, makePreview({ gaps: [gap({ stock: 3 })] }));

    expect(screen.getByText('Sin lote: 3')).toBeDefined();
    expect(screen.queryByText('Sin lote: 10')).toBeNull();
  });

  it('the notice about a changed stock is gone after reopening', async () => {
    activateAction.mockImplementation(async () => ({
      hasError: true,
      message: 'errors.productExpiry.stockLotGapChanged',
      payload: null,
    }));
    previewAction.mockImplementation(async () => reloadResult(makePreview()));
    const { rerenderWith } = renderWizard(makePreview());
    fillBothDates();
    fireEvent.click(confirmButton(2));
    await screen.findByText(activationTexts.gapChangedNotice);

    rerenderWith(false);
    rerenderWith(true);

    expect(screen.queryByText(activationTexts.gapChangedNotice)).toBeNull();
  });
});

describe('ExpiryActivationWizard: notice mode (blocking gaps)', () => {
  const blocking = (overrides: Partial<StockLotGapRow>, cause: 'STOCK_NOT_POSITIVE' | 'LOTS_EXCEED_STOCK' | 'BRANCH_CLOSED' | 'VARIANT_ARCHIVED' | 'INVENTORY_NOT_TRACKED') => ({
    ...gap(overrides),
    cause,
  });

  it('one notice per blocking gap with its variant, branch and cause', () => {
    renderWizard(
      makePreview({
        gaps: [],
        blockingGaps: [
          blocking({ stock: -2 }, 'STOCK_NOT_POSITIVE'),
          blocking({ variantId: 'v2', variantLabel: 'Mediana', stock: 3, lots: 5 }, 'LOTS_EXCEED_STOCK'),
          blocking({ variantId: 'v3', variantLabel: 'Chica', branchName: 'Norte', stock: 4 }, 'BRANCH_CLOSED'),
        ],
      }),
    );

    expect(screen.getByRole('heading', { name: activationTexts.blockedTitle })).toBeDefined();
    const notices = screen.getAllByRole('status');
    expect(notices).toHaveLength(3);
    expect(notices[0].textContent).toContain('Entera · Centro');
    expect(notices[0].textContent).toContain('El stock es -2: tiene que ser mayor a 0');
    expect(notices[1].textContent).toContain('Mediana · Centro');
    expect(notices[1].textContent).toContain('Sus lotes suman 5 unidades y el stock es 3');
    expect(notices[2].textContent).toContain('Chica · Norte');
    expect(notices[2].textContent).toContain('La sucursal está cerrada y esta variante tiene stock (4)');
  });

  it('shows no cards, no orders step and no confirm button, even if there are declarable gaps and open orders too', () => {
    renderWizard(
      makePreview({
        gaps: [GAP_B],
        blockingGaps: [blocking({ stock: -2 }, 'STOCK_NOT_POSITIVE')],
        openOrders: { count: 2, reservedUnits: 1, orders: [{ saleNumber: 12, paymentStatus: 'PAID' }] },
      }),
    );

    expect(cards()).toHaveLength(0);
    expect(screen.queryByText('#0012')).toBeNull();
    expect(screen.queryByRole('button', { name: activationTexts.ordersContinue })).toBeNull();
    expect(screen.queryByRole('button', { name: /^Activar y crear/ })).toBeNull();
    expect(screen.queryByText(activationTexts.stepOrders)).toBeNull();
    expect(screen.queryByLabelText('Fecha de vencimiento')).toBeNull();
    expect(screen.queryByLabelText(activationTexts.sameDateForAll)).toBeNull();
  });

  it('says to adjust the stock and never to equalize to the lots', () => {
    renderWizard(makePreview({ gaps: [], blockingGaps: [blocking({ stock: -2 }, 'STOCK_NOT_POSITIVE')] }));

    const text = document.body.textContent ?? '';
    expect(text).toContain('Ajustá el stock desde el detalle de la variante');
    expect(text).toContain('Ajustar stock');
    expect(text).not.toMatch(/igualar a los lotes/i);
    expect(text).not.toMatch(/igualar/i);
  });

  it('a variant that does not control stock but has a stock row: says so and points to adjusting the stock', () => {
    renderWizard(
      makePreview({
        gaps: [],
        blockingGaps: [blocking({ variantLabel: 'Sin control', stock: 4 }, 'INVENTORY_NOT_TRACKED')],
      }),
    );

    const notice = screen.getByRole('status');
    expect(notice.textContent).toContain('Sin control · Centro');
    expect(notice.textContent).toContain('Esta variante no controla stock pero tiene unidades registradas (4)');
    expect(notice.textContent).toContain('ajustá el stock');
    expect(notice.textContent).toContain('Ajustar stock');
    expect(cards()).toHaveLength(0);
  });

  it('an archived variant with stock has its own cause', () => {
    renderWizard(makePreview({ gaps: [], blockingGaps: [blocking({ stock: 2 }, 'VARIANT_ARCHIVED')] }));

    expect(screen.getByRole('status').textContent).toContain('La variante está archivada y todavía tiene stock (2)');
  });

  it('too many gaps: only the notice about the size, no cards', () => {
    renderWizard(makePreview({ gaps: [], blockingGaps: [], tooManyGaps: true, openOrders: null }));

    expect(screen.getByRole('heading', { name: activationTexts.blockedTitle })).toBeDefined();
    expect(screen.getByRole('status').textContent).toBe(activationTexts.tooManyGaps);
    expect(cards()).toHaveLength(0);
    expect(screen.queryByRole('button', { name: /^Activar y crear/ })).toBeNull();
  });

  it('too many gaps together with blocking gaps shows both', () => {
    renderWizard(
      makePreview({
        gaps: [],
        blockingGaps: [blocking({ stock: 0 }, 'STOCK_NOT_POSITIVE')],
        tooManyGaps: true,
      }),
    );

    expect(screen.getAllByRole('status')).toHaveLength(2);
  });

  it('the only button is "Cerrar", and it closes without asking', () => {
    const { onOpenChange } = renderWizard(
      makePreview({ gaps: [], blockingGaps: [blocking({ stock: -2 }, 'STOCK_NOT_POSITIVE')] }),
    );

    expect(screen.queryByRole('button', { name: 'Cancelar' })).toBeNull();
    expect(screen.queryByRole('button', { name: 'Atrás' })).toBeNull();
    const footerButtons = screen
      .getAllByRole('button')
      .filter((button) => button.textContent === activationTexts.close);
    expect(footerButtons).toHaveLength(1);

    fireEvent.click(footerButtons[0]);

    expect(onOpenChange).toHaveBeenCalledWith(false);
    expect(screen.queryByText(activationTexts.discardTitle)).toBeNull();
    expect(activateAction).not.toHaveBeenCalled();
  });
});

describe('ExpiryActivationWizard: no connection (stage 5a)', () => {
  const failedToFetch = async () => {
    throw new Error('Failed to fetch');
  };

  it('a rejected activation shows the generic toast and keeps the wizard open with what was typed', async () => {
    activateAction.mockImplementation(failedToFetch);
    const onActivated = mock(() => {});
    const { onOpenChange } = renderWizard(makePreview(), { onActivated });
    fillBothDates();

    fireEvent.click(confirmButton(2));

    await waitFor(() => expect(toastError).toHaveBeenCalledTimes(1));
    expect(toastError.mock.calls[0][0]).toBe(messages.errors.productExpiry.actionFailed);
    expect(onOpenChange).not.toHaveBeenCalled();
    expect(onActivated).not.toHaveBeenCalled();
    expect(refresh).not.toHaveBeenCalled();
    expect(toastSuccess).not.toHaveBeenCalled();
    expect(cards()).toHaveLength(2);
    expect(dateInputs().map((input) => input.value)).toEqual(['2026-12-10', '2026-12-20']);
  });

  it('after the failure isPending is false again: fields and buttons are enabled', async () => {
    activateAction.mockImplementation(failedToFetch);
    renderWizard(makePreview());
    fillBothDates();

    fireEvent.click(confirmButton(2));

    await waitFor(() => expect(toastError).toHaveBeenCalledTimes(1));
    await waitFor(() => expect((confirmButton(2) as HTMLButtonElement).disabled).toBe(false));
    expect(dateInputs()[0].disabled).toBe(false);
    expect((screen.getByRole('button', { name: 'Cancelar' }) as HTMLButtonElement).disabled).toBe(false);
  });

  it('it can be tried again and the second attempt goes through (toast, close, refresh, onActivated)', async () => {
    activateAction.mockImplementationOnce(failedToFetch);
    const onActivated = mock(() => {});
    const { onOpenChange } = renderWizard(makePreview(), { onActivated });
    fillBothDates();
    fireEvent.click(confirmButton(2));
    await waitFor(() => expect(toastError).toHaveBeenCalledTimes(1));
    await waitFor(() => expect((confirmButton(2) as HTMLButtonElement).disabled).toBe(false));

    fireEvent.click(confirmButton(2));

    await waitFor(() => expect(onOpenChange).toHaveBeenCalledWith(false));
    expect(activateAction).toHaveBeenCalledTimes(2);
    expect(toastSuccess).toHaveBeenCalledTimes(1);
    expect(onActivated).toHaveBeenCalledTimes(1);
    expect(refresh).toHaveBeenCalledTimes(1);
  });

  it('a rejected reload of the preview (after STOCK_LOT_GAP_CHANGED) also ends in the generic toast, wizard open', async () => {
    activateAction.mockImplementation(async () => ({
      hasError: true,
      message: 'errors.productExpiry.stockLotGapChanged',
      payload: null,
    }));
    previewAction.mockImplementation(failedToFetch);
    const { onOpenChange } = renderWizard(makePreview());
    fillBothDates();

    fireEvent.click(confirmButton(2));

    await waitFor(() => expect(toastError).toHaveBeenCalledTimes(1));
    expect(toastError.mock.calls[0][0]).toBe(messages.errors.productExpiry.actionFailed);
    expect(onOpenChange).not.toHaveBeenCalled();
    expect(dateInputs().map((input) => input.value)).toEqual(['2026-12-10', '2026-12-20']);
    await waitFor(() => expect((confirmButton(2) as HTMLButtonElement).disabled).toBe(false));
  });
});
