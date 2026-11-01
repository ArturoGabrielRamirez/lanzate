"use client";

import { ProductAdminVariantsList } from "@/features/products/components/admin-detail/product-admin-variants-list";
import type { ProductVariantsSectionProps } from "@/features/products/types/components";

export function ProductVariantsSection({
  variants,
  storeId,
  productId,
  subdomain,
  canDelete,
  canEdit,
  canManageStock,
}: ProductVariantsSectionProps) {
  return (
    <div className="flex flex-col gap-3">
      <ProductAdminVariantsList
        variants={variants}
        storeId={storeId}
        productId={productId}
        subdomain={subdomain}
        canDelete={canDelete}
        canEdit={canEdit}
        canManageStock={canManageStock}
      />
    </div>
  );
}
