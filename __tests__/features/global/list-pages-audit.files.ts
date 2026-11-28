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
  // operations/employees
  'app/[locale]/(private)/stores/[subdomain]/operations/employees/page.tsx',
  'app/[locale]/(private)/stores/[subdomain]/operations/employees/loading.tsx',
  'features/employees/components/employees-page-content.tsx',
  'features/employees/components/employees-table.tsx',
  'features/employees/components/employee-card-row.tsx',
  'features/employees/components/employee-row-actions.tsx',
  'features/employees/components/invitation-card-row.tsx',
  'features/employees/components/invitation-row-actions.tsx',
  'features/employees/components/employee-list-column-header.tsx',
  'features/employees/components/employees-list-skeleton.tsx',
  'features/employees/utils/build-employees-banner.ts',
  'features/employees/constants/employee-status.constants.ts',
  // operations/cash-registers
  'app/[locale]/(private)/stores/[subdomain]/operations/cash-registers/page.tsx',
  'app/[locale]/(private)/stores/[subdomain]/operations/cash-registers/loading.tsx',
  'features/cash-registers/components/admin/cash-registers-page-content.tsx',
  'features/cash-registers/components/admin/cash-registers-filters.tsx',
  'features/cash-registers/components/admin/cash-register-row.tsx',
  'features/cash-registers/components/admin/cash-register-list-column-header.tsx',
  'features/cash-registers/components/admin/cash-registers-list-skeleton.tsx',
  'features/cash-registers/utils/parse-cash-register-list-params.ts',
  'features/cash-registers/constants/cash-register-status.constants.ts',
  'features/cash-registers/constants/cash-register-list-query.constants.ts',
  // operations/cash-shifts
  'app/[locale]/(private)/stores/[subdomain]/operations/cash-shifts/page.tsx',
  'app/[locale]/(private)/stores/[subdomain]/operations/cash-shifts/loading.tsx',
  'features/cash-registers/components/admin/cash-shifts-history.tsx',
  'features/cash-registers/components/admin/cash-shift-history-row.tsx',
  'features/cash-registers/components/admin/cash-shift-history-column-header.tsx',
  'features/cash-registers/components/admin/cash-shifts-history-skeleton.tsx',
  'features/cash-registers/utils/build-cash-shifts-banner.ts',
  'features/cash-registers/actions/export-cash-shifts-csv.action.ts',
  'features/cash-registers/utils/build-cash-shifts-csv.ts',
  'features/cash-registers/constants/cash-shift-history-status.constants.ts',
];
