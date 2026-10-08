/**
 * Store Utilities Exports
 */

export { fetchAsFile } from '@/features/stores/utils/fetch-as-file';
export { formatDate, truncateText } from '@/features/stores/utils/format.utils';
export { buildBranchActivityHours, getBranchActivityHourRange } from '@/features/stores/utils/branch-today-activity.utils';
export { mapBranchToFormState } from '@/features/stores/utils/map-branch-to-form-state';
export { mapBranchFormStateToUpdateInput } from '@/features/stores/utils/map-branch-form-state-to-update-input';
export { detectOverlaps, groupByDays } from '@/features/stores/utils/opening-hours.utils';
export { mapPrismaThemeToStoreTheme } from '@/features/stores/utils/map-prisma-theme-to-store-theme';
export { buildStoreBreadcrumbs } from '@/features/stores/utils/breadcrumbs';
export { branchOpenBadgeVariant } from '@/features/stores/utils/branch-status-display';
