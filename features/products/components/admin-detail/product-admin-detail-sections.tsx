'use client';

import { Copy, Pencil } from 'lucide-react';
import { useTranslations } from 'next-intl';
import { useCallback } from 'react';

import {
  BaseCard,
  BaseCardContent,
  BaseCardHeader,
} from '@/features/global/components/base-card';
import { Button } from '@/features/global/components/button/button';
import { Item } from '@/features/global/components/item/item';
import { Text } from '@/features/global/components/typography/text/text';
import { EditProductForm } from '@/features/products/components/edit-form/edit-product-form';
import {
  PRODUCT_CARD_ROW_MESSAGES,
  PRODUCT_DETAIL_MESSAGES,
} from '@/features/products/constants';
import type { ProductAdminDetailSectionsProps } from '@/features/products/types/components';

export function ProductAdminDetailSections({
  product,
  productId,
}: ProductAdminDetailSectionsProps) {
  const t = useTranslations();

  const hasSeoData = Boolean(product.urlSlug || product.seoTitle || product.seoDescription);
  const hasAttributes = product.attributes.length > 0;
  const hasPhysical = product.physicalProduct !== null;

  const handleCopySlug = useCallback(async () => {
    if (product.urlSlug) {
      await navigator.clipboard.writeText(`/${product.urlSlug}`);
    }
  }, [product.urlSlug]);

  if (!hasAttributes && !hasPhysical && !hasSeoData) return null;

  const editTrigger = (
    <EditProductForm
      productId={productId}
      storeId={product.storeId}
      trigger={
        <Button
          variant="ghost"
          size="sm"
          startIcon={<Pencil className="h-3.5 w-3.5" />}
        >
          {t(PRODUCT_CARD_ROW_MESSAGES.EDIT)}
        </Button>
      }
    />
  );

  return (
    <div className="flex flex-col gap-3">
      {/* Attributes */}
      {hasAttributes && (
        <BaseCard variant="muted" size="sm">
          <BaseCardHeader
            title={t(PRODUCT_DETAIL_MESSAGES.ATTRIBUTES_TITLE)}
            action={editTrigger}
          />
          <BaseCardContent>
            <div className="flex flex-wrap gap-2">
              {product.attributes.flatMap((attr) =>
                attr.values.map((val) => (
                  <div
                    key={val.id}
                    className="flex flex-col rounded-lg bg-background px-3 py-2 gap-0.5"
                  >
                    <Text size="2xs" className="uppercase tracking-wider text-muted-foreground">
                      {attr.name}
                    </Text>
                    <Text size="sm" className="font-semibold">
                      {val.value}
                    </Text>
                  </div>
                ))
              )}
            </div>
          </BaseCardContent>
        </BaseCard>
      )}

      {/* Physical Details */}
      {hasPhysical && (() => {
        const p = product.physicalProduct!;
        const dims = [
          { key: 'weight', label: t(PRODUCT_DETAIL_MESSAGES.WEIGHT), value: p.weight, unit: p.weightUnit },
          { key: 'height', label: t(PRODUCT_DETAIL_MESSAGES.HEIGHT), value: p.height, unit: p.heightUnit },
          { key: 'width', label: t(PRODUCT_DETAIL_MESSAGES.WIDTH), value: p.width, unit: p.widthUnit },
          { key: 'depth', label: t(PRODUCT_DETAIL_MESSAGES.DEPTH), value: p.depth, unit: p.depthUnit },
        ].filter((d) => d.value !== null && d.value !== undefined);

        if (dims.length === 0) return null;

        return (
          <BaseCard variant="muted" size="sm">
            <BaseCardHeader
              title={t(PRODUCT_DETAIL_MESSAGES.PHYSICAL_DETAILS_TITLE)}
              action={editTrigger}
            />
            <BaseCardContent>
              <div className="grid grid-cols-2 gap-2">
                {dims.map((d) => (
                  <Item
                    key={d.key}
                    size="sm"
                    padding="sm"
                    rounded="md"
                    label={d.label}
                    description={`${d.value} ${d.unit ?? ''}`.trim()}
                  />
                ))}
              </div>
            </BaseCardContent>
          </BaseCard>
        );
      })()}

      {/* SEO & Web */}
      {hasSeoData && (
        <BaseCard variant="muted" size="sm">
          <BaseCardHeader
            title={t(PRODUCT_DETAIL_MESSAGES.SEO_WEB_TITLE)}
            action={editTrigger}
          />
          <BaseCardContent className="flex flex-col gap-2">
            {product.urlSlug && (
              <Item
                size="sm"
                padding="sm"
                rounded="md"
                label={t(PRODUCT_DETAIL_MESSAGES.URL_SLUG)}
                description={
                  <span className="flex items-center gap-1.5">
                    <span className="font-mono text-xs">/{product.urlSlug}</span>
                    <Button
                      size="icon-sm"
                      variant="ghost"
                      onClick={handleCopySlug}
                      aria-label={t(PRODUCT_DETAIL_MESSAGES.COPY_SLUG_ARIA)}
                    >
                      <Copy className="h-3 w-3" />
                    </Button>
                  </span>
                }
              />
            )}
            {product.seoTitle && (
              <Item
                size="sm"
                padding="sm"
                rounded="md"
                label={t(PRODUCT_DETAIL_MESSAGES.SEO_TITLE)}
                description={product.seoTitle}
              />
            )}
            {product.seoDescription && (
              <Item
                size="sm"
                padding="sm"
                rounded="md"
                label={t(PRODUCT_DETAIL_MESSAGES.SEO_DESCRIPTION)}
                description={product.seoDescription}
              />
            )}
          </BaseCardContent>
        </BaseCard>
      )}
    </div>
  );
}
