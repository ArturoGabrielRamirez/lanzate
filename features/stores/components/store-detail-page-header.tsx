import { getTranslations } from 'next-intl/server';

import { PageHeader } from '@/features/global/components/page-header/page-header';
import { StoreDetailHeaderRegistrar } from '@/features/stores/components/store-detail-header-registrar';
import type { StoreDetailPageHeaderProps } from '@/features/stores/types/store-detail-page-header.types';
import { buildStoreBreadcrumbs } from '@/features/stores/utils/breadcrumbs';

/**
 * Renders the title/icon/breadcrumbs row for the 4 store "detail" routes
 * (product, variant, order, branch). Shown inline only on mobile (`md:hidden`)
 * — on desktop the same data lives in the BlueprintFrame's tag/rev bar
 * instead, via StoreDetailHeaderRegistrar below.
 */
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
    <>
      <PageHeader
        className="md:hidden"
        title={title}
        breadcrumbs={breadcrumbs}
        icon={icon}
        titleSize="sm"
        actions={actions}
      />
      <StoreDetailHeaderRegistrar icon={icon} title={title} breadcrumbs={breadcrumbs} />
    </>
  );
}
