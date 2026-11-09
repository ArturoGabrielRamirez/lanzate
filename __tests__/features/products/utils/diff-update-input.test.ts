/**
 * diffUpdateInput Tests
 *
 * The product form sends only what the person changed, so a form left open cannot put back an
 * older price or name that somebody changed in the meantime.
 */

import { describe, it, expect } from 'bun:test';

import type { UpdateFullProductInput, VariantInput } from '@/features/products/types/product.types';
import { diffUpdateInput } from '@/features/products/utils/diff-update-input';

const variant = (id: string, price = 10): VariantInput => ({ id, sku: `SKU-${id}`, price, trackInventory: true, attributeValueIds: ['v1'] });

const initial: UpdateFullProductInput = {
  basicInfo: { name: 'Agua', description: 'd', status: 'ACTIVE', isFeatured: false },
  attributes: [{ name: 'Tamaño', type: 'TEXT', values: [{ id: 'v1', value: 'Chico' }] }],
  variants: [variant('a'), variant('b', 20)],
  images: [{ url: 'u1', altText: '', position: 0, isPrimary: true, cropCoords: null }],
};

const clone = (): UpdateFullProductInput => JSON.parse(JSON.stringify(initial));

describe('diffUpdateInput', () => {
  it('sends nothing when nothing changed', () => {
    expect(diffUpdateInput(initial, clone())).toEqual({});
  });

  it('sends only the changed fields of basicInfo', () => {
    const current = clone();
    current.basicInfo!.name = 'Agua mineral';
    expect(diffUpdateInput(initial, current)).toEqual({ basicInfo: { name: 'Agua mineral' } });
  });

  it('does not send variants, attributes or images when only the name changed', () => {
    const current = clone();
    current.basicInfo!.name = 'Otro';
    const result = diffUpdateInput(initial, current);
    expect(result.variants).toBeUndefined();
    expect(result.attributes).toBeUndefined();
    expect(result.images).toBeUndefined();
  });

  it('sends the changed variant in full and names the untouched one as kept', () => {
    const current = clone();
    current.variants![0].price = 99;
    const result = diffUpdateInput(initial, current);
    expect(result.variants).toEqual([{ ...variant('a'), price: 99 }]);
    expect(result.keptVariantIds).toEqual(['b']);
  });

  it('sends a new variant and keeps the others', () => {
    const current = clone();
    current.variants!.push({ id: 'c', sku: 'NEW', price: 5 });
    const result = diffUpdateInput(initial, current);
    expect(result.variants).toEqual([{ id: 'c', sku: 'NEW', price: 5 }]);
    expect(result.keptVariantIds).toEqual(['a', 'b']);
  });

  it('sends the list when a variant was removed, so the save archives it', () => {
    const current = clone();
    current.variants = [variant('a')];
    const result = diffUpdateInput(initial, current);
    expect(result.variants).toEqual([]);
    expect(result.keptVariantIds).toEqual(['a']);
  });

  it('sends every variant in full when the attributes changed', () => {
    const current = clone();
    current.attributes![0].values.push({ id: 'v2', value: 'Grande' });
    const result = diffUpdateInput(initial, current);
    expect(result.attributes).toEqual(current.attributes);
    expect(result.variants).toEqual(current.variants);
    expect(result.keptVariantIds).toBeUndefined();
  });

  it('sends the images only when they changed', () => {
    const current = clone();
    current.images![0].isPrimary = false;
    expect(diffUpdateInput(initial, current).images).toEqual(current.images);
  });

  it('ignores a basicInfo field that is now undefined', () => {
    const current = clone();
    current.basicInfo!.seoTitle = undefined;
    expect(diffUpdateInput(initial, current)).toEqual({});
  });

  it('sends the branch of the first stock load together with the variant that has the stock', () => {
    const current = clone();
    current.variants![0] = { ...variant('a'), initialStock: 7 };
    current.initialStockBranchId = 'norte';

    const result = diffUpdateInput(initial, current);

    expect(result.variants).toEqual([{ ...variant('a'), initialStock: 7 }]);
    expect(result.initialStockBranchId).toBe('norte');
  });

  it('does not send the branch when no variant is sent with stock to load', () => {
    const current = clone();
    current.basicInfo!.name = 'Otro';
    current.initialStockBranchId = 'norte';
    expect(diffUpdateInput(initial, current).initialStockBranchId).toBeUndefined();

    const withVariantNoStock = clone();
    withVariantNoStock.variants![0] = variant('a', 99);
    withVariantNoStock.initialStockBranchId = 'norte';
    expect(diffUpdateInput(initial, withVariantNoStock).initialStockBranchId).toBeUndefined();
  });
});
