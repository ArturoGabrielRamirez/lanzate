/**
 * Sale Event Admin Include
 *
 * Shared Prisma include + serializer for every admin read of a campaign
 * (list, detail, edit, flyer): whole products and picked variants (point 10),
 * each variant with its price and display label ("Rojo / M", or the SKU when
 * it has no attributes), plus every active variant of the targeted products so
 * the form can switch between "all variants" and "pick variants".
 */

import { variantDisplaySku } from '@/features/products/utils/variant-display-sku';
import type { SaleEventVariantOption } from '@/features/sale-events/types';

import type { Prisma } from '@prisma/client';

export const SALE_EVENT_VARIANT_OPTION_SELECT = {
  id: true,
  productId: true,
  sku: true,
  // variantDisplaySku needs it (an archived variant is filtered out of campaigns)
  deletedSku: true,
  price: true,
  attributeValues: { select: { attributeValue: { select: { value: true } } } },
} satisfies Prisma.ProductVariantSelect;

const ACTIVE_VARIANTS = {
  where: { deletedAt: null },
  select: SALE_EVENT_VARIANT_OPTION_SELECT,
} as const;

/**
 * Deleting a product or a variant takes it out of its campaigns; these filters
 * hide the rows left from before that (sales-bajo-variant-hard-delete-history.md)
 * so the edit form never sends back a target the save would reject.
 */
export const LIVE_SALE_EVENT_PRODUCTS = { product: { deletedAt: null } } satisfies Prisma.SaleEventProductWhereInput;
export const LIVE_SALE_EVENT_VARIANTS = { variant: { deletedAt: null } } satisfies Prisma.SaleEventVariantWhereInput;

export const SALE_EVENT_ADMIN_INCLUDE = {
  saleEventProducts: {
    where: LIVE_SALE_EVENT_PRODUCTS,
    include: { product: { include: { variants: ACTIVE_VARIANTS } } },
  },
  saleEventVariants: {
    where: LIVE_SALE_EVENT_VARIANTS,
    include: {
      variant: {
        select: {
          ...SALE_EVENT_VARIANT_OPTION_SELECT,
          product: { select: { id: true, name: true, variants: ACTIVE_VARIANTS } },
        },
      },
    },
  },
  bundle: true,
} satisfies Prisma.SaleEventInclude;

type RawVariantOption = Prisma.ProductVariantGetPayload<{ select: typeof SALE_EVENT_VARIANT_OPTION_SELECT }>;

/** Variant → { id, price, label } for client components (Decimal → number). */
export function toSaleEventVariantOption(variant: RawVariantOption): SaleEventVariantOption {
  const values = variant.attributeValues.map((av) => av.attributeValue.value);
  return {
    id: variant.id,
    price: variant.price.toNumber(),
    label: values.length > 0 ? values.join(' / ') : variantDisplaySku(variant),
  };
}

/**
 * Serializes the targets of a campaign read with SALE_EVENT_ADMIN_INCLUDE (or an
 * include extending it, e.g. with product images), keeping any extra fields.
 */
export function serializeSaleEventTargets<
  TProduct extends { variants: RawVariantOption[] },
  TVariantProduct extends { id: string; name: string; variants: RawVariantOption[] },
  TEvent extends {
    saleEventProducts: Array<{ product: TProduct }>;
    saleEventVariants: Array<{ variant: RawVariantOption & { product: TVariantProduct } }>;
  },
>(event: TEvent) {
  return {
    ...event,
    saleEventProducts: event.saleEventProducts.map((sep) => ({
      ...sep,
      product: { ...sep.product, variants: sep.product.variants.map(toSaleEventVariantOption) },
    })),
    saleEventVariants: event.saleEventVariants.map((sev) => ({
      ...sev,
      variant: {
        ...toSaleEventVariantOption(sev.variant),
        productId: sev.variant.productId,
        product: { ...sev.variant.product, variants: sev.variant.product.variants.map(toSaleEventVariantOption) },
      },
    })),
  };
}
