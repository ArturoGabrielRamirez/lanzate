import { notFound } from "next/navigation";

import { getProductAdminDetailAction } from "@/features/products/actions/get-product-admin-detail.action";
import { ProductStatusTimeline } from "@/features/products/components/admin-detail/product-status-timeline";
import type { ProductAdminTimelineFetcherProps } from "@/features/products/types/components";
import { deriveProductTimelineItems } from "@/features/products/utils/derive-product-timeline-items";

export async function ProductAdminTimelineFetcher({
  productId,
  subdomain,
  mode = "product",
}: ProductAdminTimelineFetcherProps) {
  const result = await getProductAdminDetailAction(productId, subdomain);

  if (result.hasError || !result.payload) notFound();

  const product = result.payload;
  const allItems = deriveProductTimelineItems(product);

  const statusBadgeVariant =
    product.status === "ACTIVE"
      ? "success"
      : product.status === "DRAFT"
        ? "warning"
        : "muted";

  const statusLabel =
    product.status === "ACTIVE"
      ? "Activo"
      : product.status === "DRAFT"
        ? "Borrador"
        : "Archivado";

  const title = mode === "variant" ? "Product variant's activity" : "Product's activity";

  return (
    <ProductStatusTimeline
      allItems={allItems}
      productStatus={product.status}
      variantCount={product.variants.length}
      totalStock={product.totalStock}
      statusLabel={statusLabel}
      statusBadgeVariant={statusBadgeVariant}
      title={title}
    />
  );
}
