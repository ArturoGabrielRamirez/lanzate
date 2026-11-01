import { PRODUCT_STATUS_LABEL } from "@/features/products/constants/product-timeline.constants";
import type { AdminProductDetail } from "@/features/products/types/product-detail.types";
import type { ProductTimelineItem } from "@/features/products/types/product-timeline.types";

export function deriveProductTimelineItems(
  product: AdminProductDetail,
): ProductTimelineItem[] {
  const isActive = product.status === "ACTIVE";
  // An unlimited product is always available
  const hasStock = !product.hasTrackedStock || product.totalStock > 0;

  const items: ProductTimelineItem[] = [
    {
      kind: "past",
      id: "past-CREATED",
      type: "CREATED",
      label: "Producto creado",
      createdAt: product.createdAt.toISOString(),
      iconVariant: "success",
    },
  ];

  items.push(
    isActive
      ? {
          kind: "past",
          id: "past-STATUS",
          type: "STATUS",
          label: PRODUCT_STATUS_LABEL[product.status] ?? "Activo",
          createdAt: "",
          iconVariant: "success",
        }
      : {
          kind: "future",
          id: "future-STATUS",
          type: "STATUS",
          label: PRODUCT_STATUS_LABEL[product.status] ?? "Borrador",
          iconVariant: "muted",
        },
  );

  items.push(
    isActive && hasStock
      ? {
          kind: "past",
          id: "past-STOCK",
          type: "STOCK",
          label: "Stock disponible",
          createdAt: "",
          iconVariant: "success",
        }
      : {
          kind: "future",
          id: "future-STOCK",
          type: "STOCK",
          label: "Sin stock",
          iconVariant: "muted",
        },
  );

  return items;
}
