import type { BadgeVariant } from '@/features/global/types/badge.types';

import type { ProductStatus } from '@prisma/client';

export function productStatusBadgeVariant(status: ProductStatus): BadgeVariant {
  switch (status) {
    case 'ACTIVE':   return 'success';
    case 'DRAFT':    return 'muted';
    case 'ARCHIVED': return 'danger';
    default:         return 'muted';
  }
}
