'use client';

import { TriangleAlert } from 'lucide-react';
import { useTranslations } from 'next-intl';

import { Item } from '@/features/global/components/item/item';
import type { ExpiryActivationBlockedStepProps } from '@/features/product-expiry/types';
import { describeGapTarget } from '@/features/product-expiry/utils/describe-gap-target';

/**
 * Notice mode of the wizard: stock that can't be declared as lots here (or too many gaps to list). One
 * warning per blocking gap with its cause; the way out is "Ajustar stock" on the variant, never "Igualar
 * a los lotes" (that one needs the product to track expiry already).
 */
export function ExpiryActivationBlockedStep({ blockingGaps, tooManyGaps }: ExpiryActivationBlockedStepProps) {
  const t = useTranslations('store.productExpiry.activation');

  return (
    <>
      {tooManyGaps && (
        <Item
          rounded="none"
          iconRounded="none"
          padding="sm"
          variant="warning"
          icon={<TriangleAlert />}
          iconVariant="warning"
          role="status"
          description={t('tooManyGaps')}
          descriptionClassName="whitespace-normal overflow-visible"
        />
      )}
      {blockingGaps.map((gap) => (
        <Item
          rounded="none"
          iconRounded="none"
          padding="sm"
          key={`${gap.variantId}:${gap.branchId}`}
          variant="warning"
          icon={<TriangleAlert />}
          iconVariant="warning"
          role="status"
          description={`${describeGapTarget(gap)}: ${t(`blockedCause.${gap.cause}`, { stock: gap.stock, lots: gap.lots })} ${t('blockedAdjustStock')}`}
          descriptionClassName="whitespace-normal overflow-visible"
        />
      ))}
    </>
  );
}
