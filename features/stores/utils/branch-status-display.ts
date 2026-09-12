import type { BadgeVariant } from '@/features/global/types/badge.types';

export function branchOpenBadgeVariant(openNow: boolean): BadgeVariant {
  return openNow ? 'success' : 'outline';
}
