import {
  PRODUCT_MODEL_COLORS,
  PRODUCT_MODEL_PRICE,
  PRODUCT_MODEL_PRICE_M_BLUE,
  PRODUCT_MODEL_SIZES,
  PRODUCT_MODEL_STOCK,
} from '@/features/onboarding/guides/constants/product-model-diagram.constants';
import type { ProductModelOption, ProductModelVariant } from '@/features/onboarding/guides/types/guides.types';

interface BuildProductModelVariantsArgs {
  on: Record<ProductModelOption, boolean>;
  /** Label of the single variant ("Única"). */
  singleLabel: string;
  /** Translated name of a color (`red` -> "Rojo"). */
  colorName: (key: (typeof PRODUCT_MODEL_COLORS)[number]['key']) => string;
}

/**
 * The variants of the sample t-shirt for the options that are on: none -> the single one Lanzate creates;
 * only size -> one per size; only color -> one per color; both -> one per combination (2 x 2).
 */
export function buildProductModelVariants({ on, singleLabel, colorName }: BuildProductModelVariantsArgs): ProductModelVariant[] {
  const sizes = on.size ? PRODUCT_MODEL_SIZES.map((size) => ({ key: size, label: size })) : [null];
  const colors = on.color ? PRODUCT_MODEL_COLORS.map((color) => ({ ...color, label: colorName(color.key) })) : [null];

  if (!on.size && !on.color) {
    return [{ key: 'single', label: singleLabel, price: PRODUCT_MODEL_PRICE, stock: PRODUCT_MODEL_STOCK.single }];
  }

  return sizes.flatMap((size) =>
    colors.map((color) => {
      const key = [size?.key, color?.key].filter(Boolean).join('-');
      return {
        key,
        label: [size?.label, color?.label].filter(Boolean).join(' · '),
        swatch: color?.swatch,
        price: key === 'M-blue' ? PRODUCT_MODEL_PRICE_M_BLUE : PRODUCT_MODEL_PRICE,
        stock: PRODUCT_MODEL_STOCK[key] ?? 0,
      };
    }),
  );
}
