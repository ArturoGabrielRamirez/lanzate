import {
  Calendar,
  Clock,
  ExternalLink,
  FolderOpen,
  Hash,
  Tag,
} from "lucide-react";

import { Badge } from "@/features/global/components/badge/badge";
import { BaseCardContent } from "@/features/global/components/base-card";
import { DetailHeroCard, DetailItem } from "@/features/global/components/detail-hero-card";
import { Text } from "@/features/global/components/typography/text/text";
import {
  formatAbsoluteDate,
  formatRelativeDate,
} from "@/features/global/utils/date-formatting";
import { ProductAdminImageGrid } from "@/features/products/components/admin-detail/product-admin-image-grid";
import { ProductImageGallery } from "@/features/products/components/product-image-gallery";
import {
  MOCK_CATEGORIES,
  MOCK_TAGS,
} from "@/features/products/constants/product-mock.constants";
import type { ProductHeroCardProps } from "@/features/products/types/components";

export function ProductHeroCard({ product, subdomain, mode = "product" }: ProductHeroCardProps) {
  const createdAt = new Date(product.createdAt);
  const updatedAt = new Date(product.updatedAt);
  const storefrontHref = `/s/${subdomain}/products/${product.slug}`;

  return (
    <DetailHeroCard className="h-full">
      <BaseCardContent className="flex flex-col gap-3 p-0">
        {/* Desktop gallery */}
        <div className="hidden md:block h-80 overflow-hidden rounded-lg">
          <ProductImageGallery
            images={product.images}
            productName={product.name}
          />
        </div>

        {/* Mobile grid */}
        <div className="md:hidden h-64 overflow-hidden">
          <ProductAdminImageGrid
            images={product.images}
            productName={product.name}
          />
        </div>

        {/* Meta list */}
        <div className="flex flex-col gap-4 p-3">
          {/* Product identity section */}
          <div className="flex flex-col gap-1.5">
            <Text size="xs" className="font-semibold text-foreground">
              {mode === "variant" ? "Variant info" : "Product info"}
            </Text>
            <div className="flex flex-col gap-1">
              <DetailItem
                icon={<ExternalLink className="size-3.5" />}
                label="URL"
                suffix={
                  <a
                    href={storefrontHref}
                    target="_blank"
                    rel="noopener noreferrer"
                    className="font-mono text-xs font-medium text-primary underline-offset-2 hover:underline truncate max-w-32"
                  >
                    {product.slug}
                  </a>
                }
              />
              <DetailItem
                icon={<Tag className="size-3.5" />}
                label="Marca"
                suffix={
                  product.brand ? (
                    <Text size="xs" className="font-semibold">
                      {product.brand}
                    </Text>
                  ) : (
                    <Text size="xs" className="text-muted-foreground/60 italic">
                      Sin marca
                    </Text>
                  )
                }
              />
            </div>
          </div>

          {/* Classification section */}
          <div className="flex flex-col gap-1.5 pt-2 border-t border-dashed">
            <Text size="xs" className="font-semibold text-foreground">
              Clasificación
            </Text>
            <div className="flex flex-col gap-1">
              <DetailItem
                icon={<FolderOpen className="size-3.5" />}
                label="Categorías"
                suffix={
                  <div className="flex flex-wrap gap-1 justify-end">
                    {MOCK_CATEGORIES.map((cat) => (
                      <Badge key={cat.name} variant="muted" size="sm">
                        {cat.name} · {cat.count}
                      </Badge>
                    ))}
                  </div>
                }
              />
              <DetailItem
                icon={<Hash className="size-3.5" />}
                label="Etiquetas"
                suffix={
                  <div className="flex flex-wrap gap-1 justify-end">
                    {MOCK_TAGS.map((tag) => (
                      <Badge key={tag} variant="outline" size="sm">
                        #{tag}
                      </Badge>
                    ))}
                  </div>
                }
              />
            </div>
          </div>

          {/* History section */}
          <div className="flex flex-col gap-1.5 pt-2 border-t border-dashed">
            <Text size="xs" className="font-semibold text-foreground">
              Historial
            </Text>
            <div className="flex flex-col gap-1">
              <DetailItem
                icon={<Calendar className="size-3.5" />}
                label="Creado"
                suffix={
                  <span className="font-mono text-xs font-medium">
                    {formatAbsoluteDate(createdAt)}
                  </span>
                }
              />
              <DetailItem
                icon={<Clock className="size-3.5" />}
                label="Actualizado"
                suffix={
                  <span className="font-mono text-xs font-medium">
                    {formatRelativeDate(updatedAt)}
                  </span>
                }
              />
            </div>
          </div>
        </div>
      </BaseCardContent>
    </DetailHeroCard>
  );
}
