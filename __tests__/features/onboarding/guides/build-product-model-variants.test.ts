/**
 * buildProductModelVariants (first-time guidance; the product model diagram)
 * The variants of the sample t-shirt for the options that are on: one single variant with no options,
 * one per value with one option, one per combination with both. Each has its own price and stock.
 */

import { describe, expect, it } from 'bun:test';

import {
  PRODUCT_MODEL_PRICE,
  PRODUCT_MODEL_PRICE_M_BLUE,
} from '@/features/onboarding/guides/constants/product-model-diagram.constants';
import { buildProductModelVariants } from '@/features/onboarding/guides/utils/build-product-model-variants';

const COLOR_NAMES = { red: 'Rojo', blue: 'Azul' } as const;
const build = (size: boolean, color: boolean) =>
  buildProductModelVariants({ on: { size, color }, singleLabel: 'Única', colorName: (key) => COLOR_NAMES[key] });

describe('buildProductModelVariants', () => {
  it('no options: the single variant, with no swatch', () => {
    const variants = build(false, false);
    expect(variants).toHaveLength(1);
    expect(variants[0]).toMatchObject({ key: 'single', label: 'Única', price: PRODUCT_MODEL_PRICE });
    expect(variants[0].swatch).toBeUndefined();
    expect(variants[0].stock).toBeGreaterThan(0);
  });

  it('only the size: one per size, no swatch', () => {
    const variants = build(true, false);
    expect(variants.map((v) => v.label)).toEqual(['S', 'M']);
    expect(variants.every((v) => v.swatch === undefined)).toBe(true);
  });

  it('only the color: one per color, each with its swatch', () => {
    const variants = build(false, true);
    expect(variants.map((v) => v.label)).toEqual(['Rojo', 'Azul']);
    expect(variants.every((v) => typeof v.swatch === 'string')).toBe(true);
  });

  it('size and color: one per combination (2 x 2), the M in blue costs more', () => {
    const variants = build(true, true);
    expect(variants.map((v) => v.label)).toEqual(['S · Rojo', 'S · Azul', 'M · Rojo', 'M · Azul']);
    expect(new Set(variants.map((v) => v.key)).size).toBe(4);
    expect(variants.find((v) => v.key === 'M-blue')?.price).toBe(PRODUCT_MODEL_PRICE_M_BLUE);
    expect(variants.filter((v) => v.price === PRODUCT_MODEL_PRICE)).toHaveLength(3);
  });

  it('every variant has a stock of its own (none left at zero by a missing key)', () => {
    for (const [size, color] of [[false, false], [true, false], [false, true], [true, true]] as const) {
      expect(build(size, color).every((v) => v.stock > 0)).toBe(true);
    }
  });
});
