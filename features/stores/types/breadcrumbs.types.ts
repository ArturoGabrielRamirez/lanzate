import type { BreadcrumbEntry } from '@/features/global/types/breadcrumb.types';

export interface BuildStoreBreadcrumbsOptions {
  locale: string;
  subdomain: string;
  storesLabel: string;
  additionalCrumbs: BreadcrumbEntry[];
}
