'use client';

import { Pencil } from 'lucide-react';
import { useTranslations } from 'next-intl';

import {
  BaseCard,
  BaseCardContent,
  BaseCardHeader,
} from '@/features/global/components/base-card';
import { Button } from '@/features/global/components/button/button';
import { CopyButton } from '@/features/global/components/button/copy-button';
import { Item } from '@/features/global/components/item/item';
import { Text } from '@/features/global/components/typography/text/text';
import { ProductDetailEmptyValue } from '@/features/products/components/admin-detail/product-detail-empty-value';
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

  const hasAttributes = product.attributes.length > 0;
  const hasPhysical = product.physicalProduct !== null;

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
      <BaseCard variant="muted" size="sm">
        <BaseCardHeader
          title={t(PRODUCT_DETAIL_MESSAGES.ATTRIBUTES_TITLE)}
          action={editTrigger}
        />
        <BaseCardContent>
          {hasAttributes ? (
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
          ) : (
            <Text size="xs" className="text-muted-foreground/60 italic">
              Sin atributos configurados
            </Text>
          )}
        </BaseCardContent>
      </BaseCard>

      {/* Physical Details — only for physical products */}
      {hasPhysical && (() => {
        const p = product.physicalProduct!;
        const dims = [
          { key: 'weight', label: t(PRODUCT_DETAIL_MESSAGES.WEIGHT), value: p.weight, unit: p.weightUnit },
          { key: 'height', label: t(PRODUCT_DETAIL_MESSAGES.HEIGHT), value: p.height, unit: p.heightUnit },
          { key: 'width', label: t(PRODUCT_DETAIL_MESSAGES.WIDTH), value: p.width, unit: p.widthUnit },
          { key: 'depth', label: t(PRODUCT_DETAIL_MESSAGES.DEPTH), value: p.depth, unit: p.depthUnit },
        ];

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
                    description={
                      d.value !== null && d.value !== undefined
                        ? `${d.value} ${d.unit ?? ''}`.trim()
                        : '—'
                    }
                  />
                ))}
              </div>
            </BaseCardContent>
          </BaseCard>
        );
      })()}

      {/* SEO & Web */}
      <BaseCard variant="muted" size="sm">
        <BaseCardHeader
          title={t(PRODUCT_DETAIL_MESSAGES.SEO_WEB_TITLE)}
          action={editTrigger}
        />
        <BaseCardContent className="flex flex-col gap-2">
          <Item
            size="sm"
            padding="sm"
            rounded="md"
            label={t(PRODUCT_DETAIL_MESSAGES.URL_SLUG)}
            description={
              product.urlSlug ? (
                <span className="flex items-center gap-1.5">
                  <span className="font-mono text-xs">/{product.urlSlug}</span>
                  <CopyButton
                    value={`/${product.urlSlug}`}
                    size="icon-sm"
                    aria-label={t(PRODUCT_DETAIL_MESSAGES.COPY_SLUG_ARIA)}
                  />
                </span>
              ) : (
                <ProductDetailEmptyValue />
              )
            }
          />
          <Item
            size="sm"
            padding="sm"
            rounded="md"
            label={t(PRODUCT_DETAIL_MESSAGES.SEO_TITLE)}
            description={product.seoTitle ?? <ProductDetailEmptyValue />}
          />
          <Item
            size="sm"
            padding="sm"
            rounded="md"
            label={t(PRODUCT_DETAIL_MESSAGES.SEO_DESCRIPTION)}
            description={product.seoDescription ?? <ProductDetailEmptyValue />}
          />
        </BaseCardContent>
      </BaseCard>
    </div>
  );
}
