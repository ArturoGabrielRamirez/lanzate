import { Images } from "lucide-react";
import { getTranslations } from "next-intl/server";

import { BaseCardContent, BaseCardHeader } from "@/features/global/components/base-card";
import { DetailHeroCard } from "@/features/global/components/detail-hero-card";
import { ProductAdminImageGrid } from "@/features/products/components/admin-detail/product-admin-image-grid";
import { ProductImageGallery } from "@/features/products/components/product-image-gallery";
import { PRODUCT_DETAIL_MESSAGES } from "@/features/products/constants";
import type { ProductHeroCardProps } from "@/features/products/types/components";

export async function ProductHeroCard({ product, imageAspectRatio = "square" }: ProductHeroCardProps) {
  const t = await getTranslations();

  return (
    <DetailHeroCard divided size="sm" className="group">
      <BaseCardHeader
        icon={
          <span className="opacity-70 transition-opacity group-hover:opacity-100">
            <Images className="size-4" />
          </span>
        }
        title={
          <span className="opacity-70 transition-opacity group-hover:opacity-100">
            {t(PRODUCT_DETAIL_MESSAGES.IMAGES_TITLE)}
          </span>
        }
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
