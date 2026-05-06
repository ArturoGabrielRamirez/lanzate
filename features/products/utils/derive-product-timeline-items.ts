import type { AdminProductDetail } from "@/features/products/types/product-detail.types";
import type { ProductTimelineItem } from "@/features/products/types/product-timeline.types";

export function deriveProductTimelineItems(
  product: AdminProductDetail,
): ProductTimelineItem[] {
  const items: ProductTimelineItem[] = [];
  const hasVariants = product.variants.length > 0;
  const hasStock = product.totalStock > 0;
  const needsRestock =
    product.lowStockVariantCount > 0 || product.outOfStockVariantCount > 0;

  items.push({
    kind: "past",
    id: "past-CREATED",
    type: "CREATED",
    label: "Producto creado",
    createdAt: product.createdAt.toISOString(),
  });

  if (hasVariants) {
    const firstVariant = product.variants[0]!;
    const variantLabel =
      firstVariant.attributeValues.length > 0
        ? firstVariant.attributeValues.map((av) => av.value).join(" / ")
        : firstVariant.sku;
    items.push({
      kind: "past",
      id: "past-VARIANTS_ADDED",
      type: "VARIANTS_ADDED",
      label: `Primera variante: ${variantLabel}`,
      createdAt: "",
    });
  } else {
    items.push({
      kind: "future",
      id: "future-VARIANTS_ADDED",
      type: "VARIANTS_ADDED",
      label: "Añadir variantes",
    });
  }

  if (hasStock) {
    items.push({
      kind: "past",
      id: "past-STOCK_AVAILABLE",
      type: "STOCK_AVAILABLE",
      label: "Stock disponible",
      createdAt: "",
    });
  } else {
    items.push({
      kind: "future",
      id: "future-STOCK_AVAILABLE",
      type: "STOCK_AVAILABLE",
      label: "Cargar stock",
    });
  }

  if (needsRestock) {
    const parts: string[] = [];
    if (product.outOfStockVariantCount > 0) {
      parts.push(
        `${product.outOfStockVariantCount} variante${product.outOfStockVariantCount > 1 ? "s" : ""} sin stock`,
      );
    }
    if (product.lowStockVariantCount > 0) {
      parts.push(
        `${product.lowStockVariantCount} variante${product.lowStockVariantCount > 1 ? "s" : ""} con stock bajo`,
      );
    }
    items.push({
      kind: "past",
      id: "past-NEEDS_RESTOCK",
      type: "NEEDS_RESTOCK",
      label: parts.join(" · "),
      createdAt: "",
    });
  }

  return items;
}
