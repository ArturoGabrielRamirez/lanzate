import { Images, Pencil } from "lucide-react";
import { getTranslations } from "next-intl/server";

import { BaseCardContent, BaseCardHeader } from "@/features/global/components/base-card";
import { Button } from "@/features/global/components/button/button";
import { DetailHeroCard } from "@/features/global/components/detail-hero-card";
import { ProductAdminImageGrid } from "@/features/products/components/admin-detail/product-admin-image-grid";
import { ProductImagesEmptyState } from "@/features/products/components/admin-detail/product-images-empty-state";
import { EditProductForm } from "@/features/products/components/edit-form/edit-product-form";
import { ProductImageGallery } from "@/features/products/components/product-image-gallery";
import { PRODUCT_DETAIL_MESSAGES, PRODUCT_FORM_STEPS } from "@/features/products/constants";
import type { ProductHeroCardProps } from "@/features/products/types/components";

export async function ProductHeroCard({ product, imageAspectRatio = "square", canEdit = false }: ProductHeroCardProps) {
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
        action={
          canEdit ? (
            <EditProductForm
              productId={product.id}
              storeId={product.storeId}
              section={PRODUCT_FORM_STEPS.MEDIA}
              trigger={
                <Button
                  size="icon-sm"
                  variant="ghost"
                  aria-label={t(PRODUCT_DETAIL_MESSAGES.EDIT_IMAGES)}
                  // `title`, not `tooltip`: with `tooltip` the Button's root is the tooltip wrapper, so the
                  // dialog trigger that wraps this button hands its attributes to the wrapper and the click opens nothing
                  title={t(PRODUCT_DETAIL_MESSAGES.EDIT_IMAGES)}
                >
                  <Pencil className="size-3.5" />
                </Button>
              }
            />
          ) : undefined
        }
      />
      <BaseCardContent>
        {product.images.length === 0 ? (
          <ProductImagesEmptyState />
        ) : (
          <>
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
          </>
        )}
      </BaseCardContent>
    </DetailHeroCard>
  );
}
