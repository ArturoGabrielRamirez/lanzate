/**
 * getPaymentWithInvoiceData: the query is scoped to the owner
 *
 * Stage 5 of restrict-unauthenticated-actions. Prisma is mocked; this checks the exact
 * `where` (id plus the owner of the subscription) and that a miss returns null.
 */

import { beforeEach, describe, expect, it, mock } from 'bun:test';

const findFirst = mock(async (_args: unknown): Promise<unknown> => null);
const findUnique = mock(async (_args: unknown): Promise<unknown> => null);

mock.module('@/lib/prisma', () => ({ prisma: { payment: { findFirst, findUnique } } }));

const { getPaymentWithInvoiceData } = await import('@/features/billing/data/getPaymentWithInvoice.data');

beforeEach(() => {
  findFirst.mockClear();
  findUnique.mockClear();
  findFirst.mockImplementation(async () => null);
});

describe('getPaymentWithInvoiceData', () => {
  it('queries payment.findFirst with where { id, subscription: { userId } } and the invoice', async () => {
    await getPaymentWithInvoiceData('pay-1', 'user-1');

    expect(findFirst).toHaveBeenCalledTimes(1);
    expect(findFirst).toHaveBeenCalledWith({
      where: { id: 'pay-1', subscription: { userId: 'user-1' } },
      include: { invoice: true },
    });
  });

  it('does not use findUnique by id alone', async () => {
    await getPaymentWithInvoiceData('pay-1', 'user-1');

    expect(findUnique).not.toHaveBeenCalled();
  });

  it('returns null when nothing matches (missing or another user)', async () => {
    expect(await getPaymentWithInvoiceData('pay-1', 'user-2')).toBeNull();
  });

  it('returns the row when it matches', async () => {
    const row = { id: 'pay-1', invoice: null };
    findFirst.mockImplementation(async () => row);

    expect(await getPaymentWithInvoiceData('pay-1', 'user-1')).toBe(row as never);
  });
});
