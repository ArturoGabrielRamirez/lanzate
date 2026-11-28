/**
 * Repo-relative paths of the list, row, container, filters and skeleton components (and the
 * page-level files) of every list route migrated to the shared list building blocks. Each route
 * task appends its own files; the list-pages audit test reads this array.
 */
export const LIST_PAGE_AUDIT_FILES: string[] = [
  // operations/branches
  'app/[locale]/(private)/stores/[subdomain]/operations/branches/(list)/page.tsx',
  'app/[locale]/(private)/stores/[subdomain]/operations/branches/(list)/loading.tsx',
  'features/stores/components/branch-filters.tsx',
  'features/stores/components/branch-list-container.tsx',
  'features/stores/components/branch-list-fetcher.tsx',
  'features/stores/components/branch-card-row.tsx',
  'features/stores/components/branch-list-column-header.tsx',
  'features/stores/components/branch-list-skeleton.tsx',
  'features/stores/utils/build-branches-banner.ts',
  'features/stores/data/count-branches-without-opening-hours.data.ts',
];
