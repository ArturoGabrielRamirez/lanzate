'use client';

import { useTranslations } from 'next-intl';
import { useRef } from 'react';

import { ListBanner } from '@/features/global/components/list-banner/list-banner';
import { GUIDE_IDS } from '@/features/onboarding/guides/constants/guide-ids.constants';
import { useFirstTimeGuide } from '@/features/onboarding/guides/hooks/use-first-time-guide';
import { EditProductForm } from '@/features/products/components/edit-form/edit-product-form';
import { PRODUCT_FORM_STEPS } from '@/features/products/constants/create-product-form';
import type { ProductCreatedCalloutProps } from '@/features/products/types/components';

/**
 * Notice on the detail of the store's first product: what is sold, charged and counted in stock
 * are the variants. Shows until it is dismissed (the flag lives in the browser). For who can edit
 * the product it leads to the variants step of the edit form.
 *
 * The form is mounted next to the banner (not inside it) and the banner's action clicks a hidden
 * trigger of the form, like `LockedEditPencil`.
 */
export function ProductCreatedCallout({
  isFirstProduct,
  productId,
  storeId,
  subdomain,
  canEdit = false,
  canManageStock = false,
}: ProductCreatedCalloutProps) {
  const t = useTranslations('onboarding.guides.productCreated');
  const formTriggerRef = useRef<HTMLButtonElement>(null);
  const { shouldShow, dismiss } = useFirstTimeGuide({
    guideId: GUIDE_IDS.productCreatedCallout,
    eligible: isFirstProduct,
  });

  if (!shouldShow) return null;

  const canAddVariants = canEdit && !!storeId;

  return (
    <>
      <ListBanner
        variant="info"
        title={t('title')}
        message={t('message')}
        onDismiss={dismiss}
        action={canAddVariants ? { label: t('addVariantsAction'), onClick: () => formTriggerRef.current?.click() } : undefined}
      />
      {canAddVariants && (
        <EditProductForm
          productId={productId}
          storeId={storeId}
          subdomain={subdomain}
          canManageStock={canManageStock}
          section={PRODUCT_FORM_STEPS.OPTIONS_VARIANTS}
          // Exception: hidden trigger (no UI) that the code clicks to open the form, like LockedEditPencil's
          trigger={<button ref={formTriggerRef} type="button" hidden aria-hidden tabIndex={-1} />}
        />
      )}
    </>
  );
}
