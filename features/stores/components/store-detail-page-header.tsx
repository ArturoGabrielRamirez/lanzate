import { getTranslations } from 'next-intl/server';

import { PageHeader } from '@/features/global/components/page-header/page-header';
import type { StoreDetailPageHeaderProps } from '@/features/stores/types/store-detail-page-header.types';
import { buildStoreBreadcrumbs } from '@/features/stores/utils/breadcrumbs';

export async function StoreDetailPageHeader({
  locale,
  subdomain,
  title,
  additionalCrumbs,
  icon,
  actions,
}: StoreDetailPageHeaderProps) {
  const t = await getTranslations('layout.bottomNav');

  const breadcrumbs = buildStoreBreadcrumbs({
    locale,
    subdomain,
    storesLabel: t('stores'),
    additionalCrumbs,
  });

  return (
    <PageHeader
      title={title}
      breadcrumbs={breadcrumbs}
      icon={icon}
      titleSize="sm"
      actions={actions}
    />
  );
}
