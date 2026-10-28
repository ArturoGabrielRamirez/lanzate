import type { SaleEventTargetsForDisplay, SaleEventWithProducts } from '@/features/sale-events/types';

/**
 * Describe Sale Event Targets
 *
 * One line per targeted product for the campaign list, detail and flyer:
 * whole products by name ("Taza") and picked variants grouped under their
 * product ("Remera · Rojo / M, Rojo / L"), in the order they come.
 */
export function describeSaleEventTargets({ products, variants }: SaleEventTargetsForDisplay): string[] {
  const lines = products.map((product) => product.name);

  const byProduct = new Map<string, { name: string; labels: string[] }>();
  for (const variant of variants) {
    const group = byProduct.get(variant.productId) ?? { name: variant.productName, labels: [] };
    group.labels.push(variant.label);
    byProduct.set(variant.productId, group);
  }

  for (const group of byProduct.values()) {
    lines.push(`${group.name} · ${group.labels.join(', ')}`);
  }

  return lines;
}

/**
 * Flattens a campaign read with SALE_EVENT_ADMIN_INCLUDE into the input of
 * describeSaleEventTargets. saleEventVariants may be missing on older shapes.
 */
export function getSaleEventTargetsForDisplay(
  event: Pick<SaleEventWithProducts, 'saleEventProducts'> & Partial<Pick<SaleEventWithProducts, 'saleEventVariants'>>,
): SaleEventTargetsForDisplay {
  return {
    products: event.saleEventProducts.map((sep) => ({ id: sep.product.id, name: sep.product.name })),
    variants: (event.saleEventVariants ?? []).map((sev) => ({
      productId: sev.variant.productId,
      productName: sev.variant.product.name,
      label: sev.variant.label,
    })),
  };
}
