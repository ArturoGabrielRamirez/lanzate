import type { BreadcrumbEntry } from '@/features/global/types/page-header.types';

export interface BuildStoreBreadcrumbsOptions {
  locale: string;
  subdomain: string;
  storesLabel: string;
  additionalCrumbs: BreadcrumbEntry[];
}
