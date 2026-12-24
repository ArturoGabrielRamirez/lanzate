/**
 * Invoice download: auth and ownership of the route and the action
 *
 * Stage 5 of restrict-unauthenticated-actions. Covers, for both the API route and
 * downloadInvoiceAction: no session, someone else's payment (same answer as a missing one),
 * own payment without invoice, own payment with invoice. The session, the data layer and the
 * PDF service are mocked; the data mock only returns a payment when the userId it receives
 * is the owner, so a call that forgets the session user would fail.
 */

import { beforeEach, describe, expect, it, mock } from 'bun:test';

import { mockBarrelExports } from '@/__tests__/helpers/mock-barrel-exports';

const NOT_AUTHENTICATED = 'billing.errors.notAuthenticated';
const PAYMENT_NOT_FOUND = 'billing.errors.paymentNotFound';
const INVOICE_NOT_FOUND = 'billing.errors.invoiceNotFound';

const OWNER_ID = 'user-owner';
const OTHER_ID = 'user-other';

const payments: Record<string, { ownerId: string; invoice: unknown }> = {
  'pay-with-invoice': { ownerId: OWNER_ID, invoice: { id: 'inv-1', invoiceNumber: 'INV-1' } },
  'pay-no-invoice': { ownerId: OWNER_ID, invoice: null },
};

const requireAuth = mock(async (..._args: unknown[]): Promise<unknown> => ({ dbUser: { id: OWNER_ID } }));
const getPaymentWithInvoiceData = mock(async (paymentId: string, userId: string): Promise<unknown> => {
  const row = payments[paymentId];
  if (!row || row.ownerId !== userId) return null;
  return { id: paymentId, invoice: row.invoice };
});
const generateInvoicePdf = mock(async (..._args: unknown[]) => ({
  buffer: Buffer.from('%PDF-fake'),
  filename: 'INV-1.pdf',
}));

mock.module('@/features/auth/utils', () => mockBarrelExports('features/auth/utils/index.ts', { requireAuth }));
mock.module('@/features/billing/data/getPaymentWithInvoice.data', () => ({ getPaymentWithInvoiceData }));
mock.module('@/features/billing/services/generate-invoice-pdf.service', () => ({ generateInvoicePdf }));

const { GET } = await import('@/app/api/billing/invoice/[paymentId]/route');
const { downloadInvoiceAction } = await import('@/features/billing/actions/download-invoice.action');

function callRoute(paymentId: string) {
  return GET(new Request('http://localhost/api/billing/invoice/x') as never, {
    params: Promise.resolve({ paymentId }),
  });
}

function loginAs(userId: string) {
  requireAuth.mockImplementation(async () => ({ dbUser: { id: userId } }));
}

function noSession() {
  requireAuth.mockImplementation(async () => {
    throw new Error(NOT_AUTHENTICATED);
  });
}

beforeEach(() => {
  for (const fn of [requireAuth, getPaymentWithInvoiceData, generateInvoicePdf]) fn.mockClear();
  loginAs(OWNER_ID);
});

describe('GET /api/billing/invoice/[paymentId]', () => {
  it('no session: 401 and nothing is read or generated', async () => {
    noSession();

    const res = await callRoute('pay-with-invoice');

    expect(res.status).toBe(401);
    expect(getPaymentWithInvoiceData).not.toHaveBeenCalled();
    expect(generateInvoicePdf).not.toHaveBeenCalled();
  });

  it('requireAuth failing for any reason is a 401, not a 500', async () => {
    requireAuth.mockImplementation(async () => {
      throw new Error('supabase down');
    });

    const res = await callRoute('pay-with-invoice');

    expect(res.status).toBe(401);
  });

  it("someone else's payment: 404, same as a missing one, no PDF", async () => {
    loginAs(OTHER_ID);

    const foreign = await callRoute('pay-with-invoice');
    const missing = await callRoute('does-not-exist');

    expect(foreign.status).toBe(404);
    expect(missing.status).toBe(404);
    expect(await foreign.json()).toEqual(await missing.json());
    expect(generateInvoicePdf).not.toHaveBeenCalled();
  });

  it('passes the session user id to the data layer', async () => {
    await callRoute('pay-with-invoice');

    expect(getPaymentWithInvoiceData).toHaveBeenCalledWith('pay-with-invoice', OWNER_ID);
  });

  it('own payment without invoice: 404 and no PDF', async () => {
    const res = await callRoute('pay-no-invoice');

    expect(res.status).toBe(404);
    expect(generateInvoicePdf).not.toHaveBeenCalled();
  });

  it('own payment with invoice: 200 with the PDF', async () => {
    const res = await callRoute('pay-with-invoice');

    expect(res.status).toBe(200);
    expect(res.headers.get('Content-Type')).toBe('application/pdf');
    expect(res.headers.get('Content-Disposition')).toContain('INV-1.pdf');
    expect(generateInvoicePdf).toHaveBeenCalledTimes(1);
  });
});

describe('downloadInvoiceAction', () => {
  it('no session: hasError with the not-authenticated message, nothing is read', async () => {
    noSession();

    const result = await downloadInvoiceAction('pay-with-invoice');

    expect(result.hasError).toBe(true);
    expect(result.message).toBe(NOT_AUTHENTICATED);
    expect(getPaymentWithInvoiceData).not.toHaveBeenCalled();
    expect(generateInvoicePdf).not.toHaveBeenCalled();
  });

  it("someone else's payment: same PAYMENT_NOT_FOUND as a missing one, no PDF", async () => {
    loginAs(OTHER_ID);

    const foreign = await downloadInvoiceAction('pay-with-invoice');
    const missing = await downloadInvoiceAction('does-not-exist');

    expect(foreign.hasError).toBe(true);
    expect(foreign.message).toBe(PAYMENT_NOT_FOUND);
    expect(missing.message).toBe(PAYMENT_NOT_FOUND);
    expect(generateInvoicePdf).not.toHaveBeenCalled();
  });

  it('passes the session user id (not anything from the input) to the data layer', async () => {
    await downloadInvoiceAction('pay-with-invoice');

    expect(getPaymentWithInvoiceData).toHaveBeenCalledWith('pay-with-invoice', OWNER_ID);
  });

  it('own payment without invoice: INVOICE_NOT_FOUND', async () => {
    const result = await downloadInvoiceAction('pay-no-invoice');

    expect(result.hasError).toBe(true);
    expect(result.message).toBe(INVOICE_NOT_FOUND);
    expect(generateInvoicePdf).not.toHaveBeenCalled();
  });

  it('own payment with invoice: success with buffer and filename', async () => {
    const result = await downloadInvoiceAction('pay-with-invoice');

    expect(result.hasError).toBe(false);
    expect(result.payload?.filename).toBe('INV-1.pdf');
    expect(generateInvoicePdf).toHaveBeenCalledTimes(1);
  });
});
