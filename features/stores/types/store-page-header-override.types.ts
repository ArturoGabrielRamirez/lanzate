import type { BreadcrumbEntry } from '@/features/global/types/page-header.types';

import type { ReactNode } from 'react';

export interface StorePageHeaderOverride {
  tag: ReactNode;
  rev: ReactNode;
}

export interface StorePageHeaderOverrideContextValue {
  override: StorePageHeaderOverride | null;
  setOverride: (override: StorePageHeaderOverride | null) => void;
}

export interface StoreDetailHeaderRegistrarProps {
  icon?: ReactNode;
  title: ReactNode;
  breadcrumbs: BreadcrumbEntry[];
}
