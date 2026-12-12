'use client';

import { useTranslations } from 'next-intl';

import { GuideDialog } from '@/features/onboarding/guides/components/guide-dialog';
import { ProductModelExplainer } from '@/features/onboarding/guides/components/product-model-explainer';
import type { ProductModelDialogProps } from '@/features/products/types/components';

/**
 * First dialog of "Create product" (first product of the store, first time): product versus variant,
 * in two tabs. "Crear mi primer producto" hands over to the real create dialog (`onStart`, which the
 * guide runs once it has closed); every other way of closing only writes the "seen" flag.
 */
export function ProductModelDialog({ open, onDismiss, onStart }: ProductModelDialogProps) {
  const t = useTranslations('onboarding.guides.productModel');

  return (
    <GuideDialog
      open={open}
      onDismiss={onDismiss}
      title={t('title')}
      description={t('intro')}
      primaryAction={{ label: t('cta'), onClick: onStart }}
    >
      <ProductModelExplainer />
    </GuideDialog>
  );
}
