import { Images } from "lucide-react";

import { BaseCardContent, BaseCardHeader } from "@/features/global/components/base-card";
import { DetailHeroCard } from "@/features/global/components/detail-hero-card";
import { ProductAdminImageGrid } from "@/features/products/components/admin-detail/product-admin-image-grid";
import { ProductImageGallery } from "@/features/products/components/product-image-gallery";
import type { ProductHeroCardProps } from "@/features/products/types/components";

export function ProductHeroCard({ product, imageAspectRatio = "square" }: ProductHeroCardProps) {
  return (
    <DetailHeroCard divided size="sm">
      <BaseCardHeader
        icon={<Images className="size-4" />}
        title="Product's images"
      />
      <BaseCardContent>
        {/* Desktop gallery */}
        <div className="hidden md:block">
          <ProductImageGallery
            images={product.images}
            productName={product.name}
            aspectRatio={imageAspectRatio}
          />
        </div>

        {/* Mobile grid */}
        <div className="md:hidden h-64 overflow-hidden rounded-lg">
          <ProductAdminImageGrid
            images={product.images}
            productName={product.name}
          />
        </div>
      </BaseCardContent>
    </DetailHeroCard>
  );
}
