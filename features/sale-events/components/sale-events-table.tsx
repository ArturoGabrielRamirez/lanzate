'use client';


import { AlertTriangle, ExternalLink } from 'lucide-react';
import { useTranslations } from 'next-intl';
import { useState } from 'react';


import { Badge } from '@/features/global/components/badge/badge';
import { Button } from '@/features/global/components/button/button';
import { DataTable } from '@/features/global/components/table';
import type { ColumnDef } from '@/features/global/types/data-table';
import { SaleEventDetailSheet } from '@/features/sale-events/components/sale-event-detail-sheet';
import { SaleEventRowActions } from '@/features/sale-events/components/sale-event-row-actions';
import { SaleEventStatusChip } from '@/features/sale-events/components/sale-event-status-chip';
import {
  DISCOUNT_TYPE_BADGE_VARIANTS,
  SCOPE_BADGE_VARIANTS,
} from '@/features/sale-events/constants';
import type { SaleEventWithProducts, SaleEventsTableProps } from '@/features/sale-events/types';
import { deriveSaleEventDisplayStatus } from '@/features/sale-events/utils';
import { describeSaleEventTargets, getSaleEventTargetsForDisplay } from '@/features/sale-events/utils/describe-sale-event-targets';
import {
  Tooltip,
  TooltipContent,
  TooltipTrigger,
} from '@/features/shadcn/components/ui/tooltip';
import { Link } from '@/i18n/navigation';

function formatDate(date: Date | string): string {
  return new Date(date).toLocaleDateString('es-AR', {
    year: 'numeric',
    month: 'short',
    day: 'numeric',
  });
}

export function SaleEventsTable({
  events,
  storeId,
  subdomain,
  expiredEventIds,
}: SaleEventsTableProps) {
  const t = useTranslations('store.saleEvents');

  const [detailSheetOpen, setDetailSheetOpen] = useState(false);
  const [selectedEvent, setSelectedEvent] = useState<SaleEventWithProducts | null>(null);

  function handleEventNameClick(event: SaleEventWithProducts) {
    setSelectedEvent(event);
    setDetailSheetOpen(true);
  }

  const columns: ColumnDef<SaleEventWithProducts>[] = [
    {
      id: 'name',
      header: t('table.name'),
      accessor: (row) => row.name,
      sortable: true,
      cell: (_value, row) => (
        <span className="inline-flex items-center gap-1">
          <Button
            variant="link"
            onClick={() => handleEventNameClick(row)}
            className="h-auto p-0 text-left font-medium text-foreground!"
          >
            {row.name}
          </Button>
          {expiredEventIds.has(row.id) && (
            <Tooltip>
              <TooltipTrigger asChild>
                <AlertTriangle className="ml-1 inline-block h-4 w-4 text-amber-500 shrink-0 cursor-help" />
              </TooltipTrigger>
              <TooltipContent className="space-y-1.5">
                <p>{t('table.expiredProductsWarning')}</p>
                <Link
                  href={`/stores/${subdomain}/products/expiry`}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="flex items-center gap-1 text-xs text-primary-foreground underline hover:opacity-70"
                >
                  {t('table.expiredProductsLink')}
                  <ExternalLink className="h-3 w-3" />
                </Link>
              </TooltipContent>
            </Tooltip>
          )}
        </span>
      ),
    },
    {
      id: 'discountType',
      header: t('table.discountType'),
      accessor: (row) => row.discountType,
      cell: (_value, row) => (
        <span className="flex flex-wrap items-center gap-1">
          <Badge size="sm" variant={DISCOUNT_TYPE_BADGE_VARIANTS[row.discountType]}>
            {t(`discountTypes.${row.discountType}` as Parameters<typeof t>[0])}
          </Badge>
          {row.combinable && (
            <Badge size="sm" variant="teal">
              {t('table.combinable')}
            </Badge>
          )}
        </span>
      ),
    },
    {
      id: 'scope',
      header: t('table.scope'),
      accessor: (row) => row.scope,
      cell: (_value, row) => {
        // Whole products and picked variants ("Remera · Rojo / M") — point 10
        const targets =
          row.scope === 'SPECIFIC_PRODUCTS' ? describeSaleEventTargets(getSaleEventTargetsForDisplay(row)) : [];
        return (
          <div className="flex flex-col items-start gap-1">
            <Badge size="sm" variant={SCOPE_BADGE_VARIANTS[row.scope]}>
              {t(`scopes.${row.scope}` as Parameters<typeof t>[0])}
            </Badge>
            {targets.length > 0 && (
              <span className="text-xs text-muted-foreground max-w-56 truncate" title={targets.join(', ')}>
                {targets.slice(0, 2).join(' — ')}
                {targets.length > 2 && ` ${t('table.targetsMore', { count: targets.length - 2 })}`}
              </span>
            )}
          </div>
        );
      },
    },
    {
      id: 'status',
      header: t('table.status'),
      accessor: (row) => row.status,
      cell: (_value, row) => {
        const displayStatus = deriveSaleEventDisplayStatus({
          status: row.status,
          startAt: row.startAt,
          endAt: row.endAt,
        });
        return <SaleEventStatusChip displayStatus={displayStatus} />;
      },
    },
    {
      id: 'startAt',
      header: t('table.startAt'),
      accessor: (row) => row.startAt.toString(),
      cell: (_value, row) => (
        <span className="text-sm text-muted-foreground">{formatDate(row.startAt)}</span>
      ),
      sortable: true,
    },
    {
      id: 'endAt',
      header: t('table.endAt'),
      accessor: (row) => row.endAt?.toString() ?? '',
      cell: (_value, row) => (
        <span className="text-sm text-muted-foreground">
          {row.endAt ? formatDate(row.endAt) : t('table.noEndDate')}
        </span>
      ),
    },
    {
      id: 'actions',
      header: '',
      accessor: (row) => row.id,
      cell: (_value, row) => (
        <SaleEventRowActions event={row} storeId={storeId} subdomain={subdomain} />
      ),
    },
  ];

  return (
    <>
      <DataTable<SaleEventWithProducts>
        data={events}
        columns={columns}
        emptyMessage={t('emptyStateWithFilters')}
      />

      {/* Detail sheet — single instance at table level to avoid multiple open sheets */}
      {selectedEvent && (
        <SaleEventDetailSheet
          event={selectedEvent}
          subdomain={subdomain}
          open={detailSheetOpen}
          onOpenChange={setDetailSheetOpen}
        />
      )}
    </>
  );
}
