/**
 * getDeleteSaleEventNamesData — unit tests (Prisma mocked, no database).
 *
 * The delete dialog warns about the campaigns a delete takes the variant or
 * product out of (agent-os/audits/sales-bajo-variant-hard-delete-history.md,
 * decision 2):
 * - a variant: only campaigns that picked it (`SaleEventVariant`);
 * - a product: whole-product campaigns or campaigns of any of its variants;
 * - archived campaigns are left out, and the query is scoped to the store.
 */

import { beforeEach, describe, expect, it, mock } from 'bun:test';

const findMany = mock(async (_args: unknown) => [{ name: 'Hot Sale' }, { name: 'Invierno' }]);

mock.module('@/lib/prisma', () => ({
  prisma: { saleEvent: { findMany } },
}));

const { getDeleteSaleEventNamesData } = await import('@/features/products/data/get-delete-sale-event-names.data');

describe('getDeleteSaleEventNamesData', () => {
  beforeEach(() => {
    findMany.mockClear();
  });

  it('a variant: campaigns of the store, not archived, that picked that variant', async () => {
    const names = await getDeleteSaleEventNamesData('store-1', { variantId: 'variant-1' });

    expect(names).toEqual(['Hot Sale', 'Invierno']);
    expect(findMany.mock.calls[0][0]).toEqual({
      where: {
        storeId: 'store-1',
        status: { not: 'ARCHIVED' },
        OR: [{ saleEventVariants: { some: { variantId: 'variant-1' } } }],
      },
      select: { name: true },
      orderBy: { name: 'asc' },
    });
  });

  it('a product: whole-product campaigns or campaigns of any of its variants', async () => {
    await getDeleteSaleEventNamesData('store-1', { productId: 'product-1' });

    expect(findMany.mock.calls[0][0]).toEqual({
      where: {
        storeId: 'store-1',
        status: { not: 'ARCHIVED' },
        OR: [
          { saleEventProducts: { some: { productId: 'product-1' } } },
          { saleEventVariants: { some: { variant: { productId: 'product-1' } } } },
        ],
      },
      select: { name: true },
      orderBy: { name: 'asc' },
    });
  });

  it('no campaign: an empty list', async () => {
    findMany.mockImplementationOnce(async () => []);
    expect(await getDeleteSaleEventNamesData('store-1', { variantId: 'variant-1' })).toEqual([]);
  });
});
