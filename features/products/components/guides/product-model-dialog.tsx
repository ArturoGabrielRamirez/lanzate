'use client';

import { useTranslations } from 'next-intl';

import { GuideDialog } from '@/features/onboarding/guides/components/guide-dialog';
import { ProductModelDiagram } from '@/features/onboarding/guides/components/product-model-diagram';
import type { ProductModelDialogProps } from '@/features/products/types/components';

/**
 * First dialog of "Create product" (first product of the store, first time): product versus variant,
 * with the product model diagram (simple product and variants in the same drawing). "Crear mi primer producto" hands over to the real create dialog (`onStart`, which the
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
      <ProductModelDiagram />
    </GuideDialog>
  );
}
