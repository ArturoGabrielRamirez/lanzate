import type { BreadcrumbEntry } from '@/features/global/types/breadcrumb.types';

import type * as React from 'react';

export interface StoreDetailPageHeaderProps {
  locale: string;
  subdomain: string;
  title: React.ReactNode;
  additionalCrumbs: BreadcrumbEntry[];
  icon?: React.ReactNode;
  actions?: React.ReactNode;
}
