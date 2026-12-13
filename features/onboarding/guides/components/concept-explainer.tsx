'use client';

import { ArrowDown, Lamp, Shirt, Tag } from 'lucide-react';
import { useTranslations } from 'next-intl';

import { Badge } from '@/features/global/components/badge/badge';
import { BaseSurface } from '@/features/global/components/base-surface/base-surface';
import { Text } from '@/features/global/components/typography/text/text';
import { StoreModelDiagram } from '@/features/onboarding/guides/components/store-model-diagram';
import type { ConceptExplainerProps } from '@/features/onboarding/guides/types/guides.types';

const PRODUCT_VARIANT_KEYS = ['variant1', 'variant2', 'variant3'] as const;

/** Product (the sheet) -> its variants (what is sold: each one with its own price and stock). */
function ProductVariantsDiagram() {
  const t = useTranslations('onboarding.guides.concept.productVariants');

  return (
    <div className="flex min-w-0 flex-col items-center gap-2">
      <BaseSurface variant="outline" padding="sm" rounded="none" className="flex w-full min-w-0 flex-col gap-1">
        <div className="flex items-center gap-2">
          <Shirt className="h-4 w-4 shrink-0 text-primary" aria-hidden="true" />
          <Text size="sm" weight="medium">{t('product')}</Text>
        </div>
        <Text size="caption">{t('productHint')}</Text>
      </BaseSurface>
      <ArrowDown className="h-4 w-4 text-muted-foreground" aria-hidden="true" />
      <BaseSurface variant="primary" padding="sm" rounded="none" className="flex w-full min-w-0 flex-col gap-2">
        <div className="flex items-center gap-2">
          <Tag className="h-4 w-4 shrink-0 text-primary" aria-hidden="true" />
          <Badge variant="primary" size="sm">{t('variantsBadge')}</Badge>
        </div>
        <Text size="caption">{t('variantsHint')}</Text>
        <ul className="flex min-w-0 flex-col gap-1">
          {PRODUCT_VARIANT_KEYS.map((key) => (
            <li key={key} className="flex min-w-0 flex-wrap items-center justify-between gap-x-2">
              <Text size="sm" weight="medium">{t(`${key}.name`)}</Text>
              <Text size="caption">{t(`${key}.detail`)}</Text>
            </li>
          ))}
        </ul>
      </BaseSurface>
    </div>
  );
}

/** Simple product -> its single variant, which Lanzate creates by itself (nothing to do for the user). */
function ProductSimpleDiagram() {
  const t = useTranslations('onboarding.guides.concept.productSimple');

  return (
    <div className="flex min-w-0 flex-col items-center gap-2">
      <BaseSurface variant="outline" padding="sm" rounded="none" className="flex w-full min-w-0 flex-col gap-1">
        <div className="flex items-center gap-2">
          <Lamp className="h-4 w-4 shrink-0 text-primary" aria-hidden="true" />
          <Text size="sm" weight="medium">{t('product')}</Text>
        </div>
        <Text size="caption">{t('productHint')}</Text>
      </BaseSurface>
      <ArrowDown className="h-4 w-4 text-muted-foreground" aria-hidden="true" />
      <BaseSurface variant="primary" padding="sm" rounded="none" className="flex w-full min-w-0 flex-col gap-1">
        <div className="flex items-center gap-2">
          <Tag className="h-4 w-4 shrink-0 text-primary" aria-hidden="true" />
          <Badge variant="primary" size="sm">{t('variantBadge')}</Badge>
        </div>
        <Text size="caption">{t('variantHint')}</Text>
        <div className="flex min-w-0 flex-wrap items-center justify-between gap-x-2">
          <Text size="sm" weight="medium">{t('variantName')}</Text>
          <Text size="caption">{t('variantDetail')}</Text>
        </div>
      </BaseSurface>
    </div>
  );
}

/**
 * Small diagram that explains one concept of the app. One variant per concept, the same wherever it is
 * used (dialogs and the "?" panel). The product ones are still drawings; the store one
 * (`StoreModelDiagram`) runs a short tour and answers to hover, focus and tap.
 */
export function ConceptExplainer({ variant }: ConceptExplainerProps) {
  switch (variant) {
    case 'storeBranch':
      return <StoreModelDiagram />;
    case 'productVariants':
      return <ProductVariantsDiagram />;
    case 'productSimple':
      return <ProductSimpleDiagram />;
  }
}
