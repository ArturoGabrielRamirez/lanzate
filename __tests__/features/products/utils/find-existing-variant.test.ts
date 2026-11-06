/**
 * findExistingVariant Tests
 *
 * How saving the product form finds the variant each variant of the form already is. The id is
 * what keeps a variant the same when its sku is edited.
 */

import { describe, it, expect } from 'bun:test';

import { findExistingVariant } from '@/features/products/utils/find-existing-variant';

const water = { id: 'v-water', sku: 'KSK-AGUA-001' };
const soda = { id: 'v-soda', sku: 'KSK-COCA-001' };
const byId = new Map([water, soda].map((variant) => [variant.id, variant]));
const bySku = new Map([water, soda].map((variant) => [variant.sku, variant]));

describe('findExistingVariant', () => {
  it('finds the variant by its id even when the sku was edited', () => {
    // The simple product form edited the sku: without the id this looked like a new variant
    expect(findExistingVariant({ id: 'v-water', sku: 'KSK-AGUA-NUEVO' }, byId, bySku)).toBe(water);
  });

  it('does not find a variant whose sku was edited when the id is not sent', () => {
    expect(findExistingVariant({ sku: 'KSK-AGUA-NUEVO' }, byId, bySku)).toBeUndefined();
  });

  it('falls back to the sku when no id is sent', () => {
    expect(findExistingVariant({ sku: 'KSK-COCA-001' }, byId, bySku)).toBe(soda);
  });

  it('falls back to the sku when the id is not one of the product', () => {
    expect(findExistingVariant({ id: 'v-unknown', sku: 'KSK-COCA-001' }, byId, bySku)).toBe(soda);
  });

  it('prefers the id over the sku when they point to different variants', () => {
    expect(findExistingVariant({ id: 'v-water', sku: 'KSK-COCA-001' }, byId, bySku)).toBe(water);
  });

  it('finds nothing for a variant that is new', () => {
    expect(findExistingVariant({ sku: 'KSK-NUEVA' }, byId, bySku)).toBeUndefined();
  });
});
