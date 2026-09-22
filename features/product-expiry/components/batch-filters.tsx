'use client';

/**
 * BatchFilters Component
 *
 * Filter controls for the batch operations list.
 * Uses nuqs for URL state: status, branchId, and categoryId filters.
 */

import { parseAsString, useQueryStates } from 'nuqs';
import { useTransition } from 'react';

import { BatchStatusSelect } from '@/features/product-expiry/components/batch-status-select';
import type { BatchFiltersProps } from '@/features/product-expiry/types';
import { cn } from '@/features/shadcn/utils/cn';

export function BatchFilters({ className }: BatchFiltersProps) {
  const [, startTransition] = useTransition();

  const [params, setParams] = useQueryStates(
    {
      status: parseAsString.withDefault(''),
      branchId: parseAsString.withDefault(''),
      categoryId: parseAsString.withDefault(''),
    },
    { shallow: false },
  );

  function handleStatusChange(value: string) {
    startTransition(() => {
      void setParams({ status: value });
    });
  }

  return (
    <div className={cn('flex flex-col gap-3 sm:flex-row sm:items-center', className)}>
      <BatchStatusSelect value={params.status} onChange={handleStatusChange} />
    </div>
  );
}
