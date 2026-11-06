'use client';

import { X } from 'lucide-react';
import { useTranslations } from 'next-intl';
import { parseAsInteger, parseAsString, useQueryStates } from 'nuqs';
import { useTransition } from 'react';

import { Button } from '@/features/global/components/button/button';
import { ToggleGroup } from '@/features/global/components/toggle-group/toggle-group';
import { EXPIRY_REPORTS_FILTER_ALL as ALL } from '@/features/product-expiry/constants/defaults';
import { BatchAdjustmentStatus, BatchAdjustmentType } from '@/features/product-expiry/types';
import type { ExpiryReportsFiltersProps } from '@/features/product-expiry/types/expiry-reports-ui.types';
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from '@/features/shadcn/components/ui/select';

/**
 * ExpiryReportsFilters - status/type filters for /products/expiry/reports,
 * nuqs-driven (shallow: false → server refetch), plus a notice + clear link
 * when the list is scoped to a single batch via `batchId` ("Ver historial de
 * este lote" from batch-row-actions.tsx).
 *
 * Both filters have a visible label (before, two selects both said "Todos" and nothing told them
 * apart), and the status is a toggle with the pending count: the pending ones are what someone
 * comes here for, so they are one tap away, also on a phone.
 */
export function ExpiryReportsFilters({ pendingCount }: ExpiryReportsFiltersProps) {
  const t = useTranslations('store.productExpiry');
  const [isPending, startTransition] = useTransition();

  const [params, setParams] = useQueryStates(
    {
      status: parseAsString.withDefault(''),
      type: parseAsString.withDefault(''),
      batchId: parseAsString.withDefault(''),
      page: parseAsInteger.withDefault(1),
    },
    { shallow: false },
  );

  const handleStatusChange = (value: string) => {
    startTransition(() => {
      void setParams({ status: value === ALL ? '' : value, page: 1 });
    });
  };

  const handleTypeChange = (value: string) => {
    startTransition(() => {
      void setParams({ type: value === ALL ? '' : value, page: 1 });
    });
  };

  const handleClearBatchFilter = () => {
    startTransition(() => {
      void setParams({ batchId: '', page: 1 });
    });
  };

  return (
    <div className="flex flex-col gap-3">
      {params.batchId && (
        <div className="flex items-center justify-between gap-2 rounded-lg border border-blue-500/20 bg-blue-500/5 px-3 py-2">
          <span className="text-sm text-blue-700 dark:text-blue-300">{t('reportsPage.batchFilterNotice')}</span>
          <Button type="button" variant="link" size="sm" disabled={isPending} onClick={handleClearBatchFilter}>
            <X className="size-3.5 mr-1" />
            {t('reportsPage.clearBatchFilter')}
          </Button>
        </div>
      )}

      <div className="flex flex-col gap-3 sm:flex-row sm:flex-wrap sm:items-end">
        <div className="flex flex-col gap-1.5">
          <span className="text-xs font-medium text-muted-foreground">{t('reportsPage.filterStatusLabel')}</span>
          <ToggleGroup
            aria-label={t('reportsPage.filterStatusLabel')}
            value={params.status || ALL}
            onValueChange={handleStatusChange}
            options={[
              {
                value: BatchAdjustmentStatus.PENDING,
                label: t('reportsPage.filterStatusPending', { count: pendingCount }),
                disabled: isPending,
              },
              { value: BatchAdjustmentStatus.APPROVED, label: t('reportsPage.filterStatusApproved'), disabled: isPending },
              { value: BatchAdjustmentStatus.REJECTED, label: t('reportsPage.filterStatusRejected'), disabled: isPending },
              { value: ALL, label: t('reportsPage.filterStatusAll'), disabled: isPending },
            ]}
          />
        </div>

        <div className="flex flex-col gap-1.5">
          <span id="expiry-reports-type-label" className="text-xs font-medium text-muted-foreground">
            {t('reportsPage.filterTypeLabel')}
          </span>
          <Select value={params.type || ALL} onValueChange={handleTypeChange} disabled={isPending}>
            <SelectTrigger className="w-full sm:w-56" aria-labelledby="expiry-reports-type-label">
              <SelectValue placeholder={t('reportsPage.filterTypeLabel')} />
            </SelectTrigger>
            <SelectContent>
              <SelectItem value={ALL}>{t('reportsPage.filterTypeAll')}</SelectItem>
              <SelectItem value={BatchAdjustmentType.PERDIDA_TOTAL}>{t('report.typePerdidaTotal')}</SelectItem>
              <SelectItem value={BatchAdjustmentType.RECLAMO_PROVEEDOR}>{t('report.typeReclamoProveedor')}</SelectItem>
              <SelectItem value={BatchAdjustmentType.RENOVADO}>{t('report.typeRenovado')}</SelectItem>
              <SelectItem value={BatchAdjustmentType.CARGA_ERRONEA}>{t('report.typeCargaErronea')}</SelectItem>
              <SelectItem value={BatchAdjustmentType.CORRECCION_CANTIDAD}>{t('report.typeCorreccionCantidad')}</SelectItem>
            </SelectContent>
          </Select>
        </div>
      </div>
    </div>
  );
}
