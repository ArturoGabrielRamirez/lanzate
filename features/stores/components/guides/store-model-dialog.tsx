'use client';

import { useTranslations } from 'next-intl';

import { ConceptExplainer } from '@/features/onboarding/guides/components/concept-explainer';
import { GuideDialog } from '@/features/onboarding/guides/components/guide-dialog';
import type { StoreModelDialogProps } from '@/features/stores/types/components';

/**
 * First dialog of "Create store" (first own store, first time): store, branch and cash register
 * (the last one optional). "Crear mi tienda" hands over to the real create dialog (`onStart`, which
 * the guide runs once it has closed); every other way of closing only writes the "seen" flag.
 */
export function StoreModelDialog({ open, onDismiss, onStart }: StoreModelDialogProps) {
  const t = useTranslations('onboarding.guides.storeModel');

  return (
    <GuideDialog
      open={open}
      onDismiss={onDismiss}
      title={t('title')}
      description={t('intro')}
      primaryAction={{ label: t('cta'), onClick: onStart }}
    >
      <ConceptExplainer variant="storeBranch" />
    </GuideDialog>
  );
}
