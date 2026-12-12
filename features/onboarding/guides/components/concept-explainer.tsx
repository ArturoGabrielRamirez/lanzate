'use client';

import { ArrowDown, Banknote, Building2, Store } from 'lucide-react';
import { useTranslations } from 'next-intl';

import { Badge } from '@/features/global/components/badge/badge';
import { BaseSurface } from '@/features/global/components/base-surface/base-surface';
import { Text } from '@/features/global/components/typography/text/text';
import type { ConceptExplainerProps } from '@/features/onboarding/guides/types/guides.types';

/** Store -> main branch + main cash register. */
function StoreBranchDiagram() {
  const t = useTranslations('onboarding.guides.concept.storeBranch');

  return (
    <div className="flex min-w-0 flex-col items-center gap-2">
      <BaseSurface variant="outline" padding="sm" rounded="none" className="flex w-full min-w-0 flex-col gap-1">
        <div className="flex items-center gap-2">
          <Store className="h-4 w-4 shrink-0 text-primary" aria-hidden="true" />
          <Text size="sm" weight="medium">{t('store')}</Text>
        </div>
        <Text size="caption">{t('storeHint')}</Text>
      </BaseSurface>
      <ArrowDown className="h-4 w-4 text-muted-foreground" aria-hidden="true" />
      <div className="grid w-full grid-cols-2 gap-2">
        <BaseSurface variant="primary" padding="sm" rounded="none" className="flex min-w-0 flex-col gap-1">
          <div className="flex items-center gap-1.5">
            <Building2 className="h-4 w-4 shrink-0 text-primary" aria-hidden="true" />
            <Badge variant="primary" size="sm">{t('mainBadge')}</Badge>
          </div>
          <Text size="sm" weight="medium">{t('branch')}</Text>
          <Text size="caption">{t('branchHint')}</Text>
        </BaseSurface>
        <BaseSurface variant="outline" padding="sm" rounded="none" className="flex min-w-0 flex-col gap-1">
          <Banknote className="h-4 w-4 shrink-0 text-muted-foreground" aria-hidden="true" />
          <Text size="sm" weight="medium">{t('register')}</Text>
          <Text size="caption">{t('registerHint')}</Text>
        </BaseSurface>
      </div>
    </div>
  );
}

/**
 * Small diagram that explains one concept of the app. One variant per concept; `size` is accepted for
 * the "?" panel but both sizes show the same hints. No animation (it is a drawing, not a hint that moves).
 */
export function ConceptExplainer({ variant }: ConceptExplainerProps) {
  switch (variant) {
    case 'storeBranch':
      return <StoreBranchDiagram />;
  }
}
