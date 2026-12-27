import { getTranslations } from 'next-intl/server';

import { Breadcrumbs } from '@/features/global/components/breadcrumbs';
import { StoreDetailHeaderRegistrar } from '@/features/stores/components/store-detail-header-registrar';
import type { StoreDetailPageHeaderProps } from '@/features/stores/types/store-detail-page-header.types';
import { buildStoreBreadcrumbs } from '@/features/stores/utils/breadcrumbs';

/**
 * Renders the breadcrumbs row (and actions) for the store "detail" routes
 * (product, variant, order, withdrawal request, branch, cash shift). Shown inline only on mobile (`md:hidden`),
 * breadcrumbs only: the page's own cards already show the avatar and title there. On desktop the same data lives in the BlueprintFrame's tag/rev bar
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
      <header className="mb-2 flex flex-col md:hidden">
        <div className="flex min-w-0 shrink items-center gap-4 overflow-hidden">
          <Breadcrumbs items={breadcrumbs} />
          {actions && <div className="flex shrink-0 items-center gap-2">{actions}</div>}
        </div>
      </header>
      <StoreDetailHeaderRegistrar icon={icon} title={title} breadcrumbs={breadcrumbs} />
    </>
  );
}
