import type { ProductModelOption, ProductModelStep } from '@/features/onboarding/guides/types/guides.types';

/**
 * Order of the tour: the product alone, its single variant (simple product), then the size and the color
 * are added one at a time (the variants split) and, last, one variant is sold.
 */
export const PRODUCT_MODEL_STEPS: readonly ProductModelStep[] = ['product', 'simple', 'size', 'color', 'sale'];

/** How long the tour stays on each step (ms): long enough to read the whole hint below the drawing. */
export const PRODUCT_MODEL_STEP_MS: Record<ProductModelStep, number> = {
  product: 4600,
  simple: 5400,
  size: 5600,
  color: 6600,
  sale: 5600,
};

/** In the size and color steps, how long the new option shows turned off before it turns on (ms). */
export const PRODUCT_MODEL_OPTION_ON_DELAY_MS = 900;

/** In the sale step, how long before the stock of the sold variant goes down (ms). */
export const PRODUCT_MODEL_SALE_DELAY_MS = 500;

/** The options, in the order the tour adds them. */
export const PRODUCT_MODEL_OPTIONS: readonly ProductModelOption[] = ['size', 'color'];

/** Values of the sample options. The size labels are the same in every language; the colors are translated. */
export const PRODUCT_MODEL_SIZES = ['S', 'M'] as const;
export const PRODUCT_MODEL_COLORS = [
  { key: 'red', swatch: '#e0533f' },
  { key: 'blue', swatch: '#3f6fe0' },
] as const;

/** Sample price of the t-shirt; the M in blue costs more (each variant has its own price). */
export const PRODUCT_MODEL_PRICE = 12000;
export const PRODUCT_MODEL_PRICE_M_BLUE = 13500;

/** Sample stock of each variant, by key (`single`, a size, a color, or `size-color`). */
export const PRODUCT_MODEL_STOCK: Record<string, number> = {
  single: 22,
  S: 14,
  M: 8,
  red: 13,
  blue: 9,
  'S-red': 8,
  'S-blue': 6,
  'M-red': 5,
  'M-blue': 3,
};
