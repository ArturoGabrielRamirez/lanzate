import {
  Calendar,
  Clock,
  ExternalLink,
  FolderOpen,
  Hash,
  Tag,
} from "lucide-react";

import { Badge } from "@/features/global/components/badge/badge";
import {
  BaseCard,
  BaseCardContent,
} from "@/features/global/components/base-card";
import { Item } from "@/features/global/components/item/item";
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

export function ProductHeroCard({ product, subdomain }: ProductHeroCardProps) {
  const createdAt = new Date(product.createdAt);
  const updatedAt = new Date(product.updatedAt);
  const storefrontHref = `/s/${subdomain}/products/${product.slug}`;

  return (
    <BaseCard rounded="md" padding="none" grainy>
      <BaseCardContent className="flex flex-col gap-3 p-0">
        {/* Desktop gallery */}
        <div className="hidden md:block overflow-hidden rounded-lg">
          <ProductImageGallery
            images={product.images}
            productName={product.name}
          />
        </div>

        {/* Mobile grid */}
        <div className="md:hidden">
          <ProductAdminImageGrid
            images={product.images}
            productName={product.name}
          />
        </div>

        {/* Meta list */}
        <div className="flex flex-col gap-1 p-3">
          <Item
            layout="horizontal"
            size="sm"
            padding="none"
            rounded="md"
            className="pr-2"
            variant="ghost"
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
          <Item
            layout="horizontal"
            size="sm"
            padding="none"
            className="pr-2"
            rounded="md"
            variant="ghost"
            icon={<Tag className="size-3.5" />}
            iconVariant="muted"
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
          <Item
            layout="horizontal"
            size="sm"
            padding="none"
            className="pr-2"
            rounded="md"
            variant="ghost"
            icon={<FolderOpen className="size-3.5" />}
            iconVariant="muted"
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
          <Item
            layout="horizontal"
            size="sm"
            padding="none"
            className="pr-2"
            rounded="md"
            variant="ghost"
            icon={<Hash className="size-3.5" />}
            iconVariant="muted"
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
          <Item
            layout="horizontal"
            size="sm"
            padding="none"
            rounded="md"
            className="pr-2"
            variant="ghost"
            icon={<Calendar className="size-3.5" />}
            label="Creado"
            suffix={
              <span className="font-mono text-xs font-medium">
                {formatAbsoluteDate(createdAt)}
              </span>
            }
          />
          <Item
            layout="horizontal"
            size="sm"
            padding="none"
            rounded="md"
            className="pr-2"
            variant="ghost"
            icon={<Clock className="size-3.5" />}
            label="Actualizado"
            suffix={
              <span className="font-mono text-xs font-medium">
                {formatRelativeDate(updatedAt)}
              </span>
            }
          />
        </div>
      </BaseCardContent>
    </BaseCard>
  );
}
