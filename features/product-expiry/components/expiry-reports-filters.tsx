'use client';

import { X } from 'lucide-react';
import { useTranslations } from 'next-intl';
import { parseAsInteger, parseAsString, useQueryStates } from 'nuqs';
import { useTransition } from 'react';

import { Button } from '@/features/global/components/button/button';
import { BatchAdjustmentStatus, BatchAdjustmentType } from '@/features/product-expiry/types';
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
 */
export function ExpiryReportsFilters() {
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
      void setParams({ status: value === 'ALL' ? '' : value, page: 1 });
    });
  };

  const handleTypeChange = (value: string) => {
    startTransition(() => {
      void setParams({ type: value === 'ALL' ? '' : value, page: 1 });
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

      <div className="flex items-center gap-2 flex-wrap">
        <Select value={params.status || 'ALL'} onValueChange={handleStatusChange} disabled={isPending}>
          <SelectTrigger className="w-40">
            <SelectValue placeholder={t('reportsPage.filterStatusLabel')} />
          </SelectTrigger>
          <SelectContent>
            <SelectItem value="ALL">{t('reportsPage.filterStatusAll')}</SelectItem>
            <SelectItem value={BatchAdjustmentStatus.PENDING}>{t('recentReports.statusPending')}</SelectItem>
            <SelectItem value={BatchAdjustmentStatus.APPROVED}>{t('recentReports.statusApproved')}</SelectItem>
            <SelectItem value={BatchAdjustmentStatus.REJECTED}>{t('recentReports.statusRejected')}</SelectItem>
          </SelectContent>
        </Select>

        <Select value={params.type || 'ALL'} onValueChange={handleTypeChange} disabled={isPending}>
          <SelectTrigger className="w-52">
            <SelectValue placeholder={t('reportsPage.filterTypeLabel')} />
          </SelectTrigger>
          <SelectContent>
            <SelectItem value="ALL">{t('reportsPage.filterTypeAll')}</SelectItem>
            <SelectItem value={BatchAdjustmentType.PERDIDA_TOTAL}>{t('report.typePerdidaTotal')}</SelectItem>
            <SelectItem value={BatchAdjustmentType.RECLAMO_PROVEEDOR}>{t('report.typeReclamoProveedor')}</SelectItem>
            <SelectItem value={BatchAdjustmentType.RENOVADO}>{t('report.typeRenovado')}</SelectItem>
            <SelectItem value={BatchAdjustmentType.CARGA_ERRONEA}>{t('report.typeCargaErronea')}</SelectItem>
            <SelectItem value={BatchAdjustmentType.CORRECCION_CANTIDAD}>{t('report.typeCorreccionCantidad')}</SelectItem>
          </SelectContent>
        </Select>
      </div>
    </div>
  );
}
