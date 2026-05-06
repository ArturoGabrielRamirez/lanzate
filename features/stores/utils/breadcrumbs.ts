import type { BreadcrumbEntry } from '@/features/global/types/page-header.types';
import type { BuildStoreBreadcrumbsOptions } from '@/features/stores/types/breadcrumbs.types';

export function buildStoreBreadcrumbs({
  locale,
  subdomain,
  storesLabel,
  additionalCrumbs,
}: BuildStoreBreadcrumbsOptions): BreadcrumbEntry[] {
  const storeBase = `/${locale}/stores/${subdomain}`;
  return [
    { label: storesLabel, href: `/${locale}/stores` },
    { label: subdomain, href: storeBase },
    ...additionalCrumbs,
  ];
}
