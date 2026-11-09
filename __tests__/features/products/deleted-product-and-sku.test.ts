/**
 * Deleted products and archived variants — the pure helpers (no database).
 *
 * agent-os/audits/sales-bajo-archived-variant-stock.md:
 * - archiving a variant frees its SKU (`<sku>~del~<id>`) and keeps the
 *   original in `deletedSku`; screens show the original (variantDisplaySku,
 *   getVariantDisplayLabel, the refund dialog's lines);
 * - a deleted product never shows in the panel's list, not even under the
 *   "Archivados" filter (buildBaseProductWhere).
 */

import { describe, expect, it } from 'bun:test';

import { getVariantDisplayLabel } from '@/features/product-expiry/utils/get-variant-display-label';
import { buildBaseProductWhere } from '@/features/products/utils/build-product-where';
import { variantDisplaySku } from '@/features/products/utils/variant-display-sku';
import { getOrderRefundLines } from '@/features/sales/utils/get-order-refund-lines';
import type { SerializedOrderDetail } from '@/features/sales/utils/serialize-order-detail';

describe('variantDisplaySku', () => {
  it('a live variant shows its SKU', () => {
    expect(variantDisplaySku({ sku: 'REM-ROJA-M', deletedSku: null })).toBe('REM-ROJA-M');
    expect(variantDisplaySku({ sku: 'REM-ROJA-M' })).toBe('REM-ROJA-M');
  });

  it('an archived variant shows the original, never the rewritten one', () => {
    expect(variantDisplaySku({ sku: 'REM-ROJA-M~del~cv123', deletedSku: 'REM-ROJA-M' })).toBe('REM-ROJA-M');
  });

  it('getVariantDisplayLabel falls back to the original SKU too', () => {
    expect(getVariantDisplayLabel({ sku: 'TAZA~del~cv9', deletedSku: 'TAZA', attributeValues: [] })).toBe('TAZA');
  });
});

describe('getOrderRefundLines — old order of an archived variant (no SKU snapshot)', () => {
  it('shows the original SKU', () => {
    const order = {
      items: [{
        id: 'item-1',
        productId: 'product-1',
        productNameSnapshot: 'Remera',
        variantSkuSnapshot: null,
        variantId: 'variant-1',
        isDigitalSnapshot: false,
        quantity: 1,
        returnedQuantity: 0,
        lineTotal: 100,
        product: { trackInventory: true },
        variant: { sku: 'REM-ROJA-M~del~variant-1', deletedSku: 'REM-ROJA-M', trackInventory: true, attributeValues: [] },
      }],
    } as unknown as SerializedOrderDetail;

    expect(getOrderRefundLines(order)[0].sku).toBe('REM-ROJA-M');
  });
});

describe('buildBaseProductWhere — deleted products', () => {
  it('the default listing excludes them', () => {
    expect(buildBaseProductWhere({ storeId: 'store-1' })).toMatchObject({ storeId: 'store-1', deletedAt: null });
  });

  it('the "Archivados" filter excludes them too', () => {
    expect(buildBaseProductWhere({ storeId: 'store-1', status: 'ARCHIVED' })).toMatchObject({
      storeId: 'store-1',
      status: 'ARCHIVED',
      deletedAt: null,
    });
  });
});
