'use client';

/**
 * SaleEventsTable Component
 *
 * Displays sale events using DataTable on desktop.
 * Each row shows: name, discount type, scope, display status, dates, and actions.
 */

import { Badge } from '@/features/global/components/badge/badge';
import { DataTable } from '@/features/global/components/table';
import type { ColumnDef } from '@/features/global/types/data-table';
import {
  DISCOUNT_TYPE_BADGE_CLASSES,
  DISCOUNT_TYPE_LABELS,
  SCOPE_BADGE_CLASSES,
  SCOPE_LABELS,
} from '@/features/sale-events/constants';
import { SaleEventRowActions } from '@/features/sale-events/components/sale-event-row-actions';
import { SaleEventStatusChip } from '@/features/sale-events/components/sale-event-status-chip';
import type { SaleEventWithProducts, SaleEventsTableProps } from '@/features/sale-events/types';
import { deriveSaleEventDisplayStatus } from '@/features/sale-events/utils';

function formatDate(date: Date | string | null): string {
  if (!date) return 'Sin fecha de fin';
  return new Date(date).toLocaleDateString('es-AR', {
    year: 'numeric',
    month: 'short',
    day: 'numeric',
  });
}

export function SaleEventsTable({ events, storeId, subdomain }: SaleEventsTableProps) {
  const columns: ColumnDef<SaleEventWithProducts>[] = [
    {
      id: 'name',
      header: 'Nombre',
      accessor: (row) => row.name,
      sortable: true,
    },
    {
      id: 'discountType',
      header: 'Tipo',
      accessor: (row) => row.discountType,
      cell: (_value, row) => (
        <Badge size="sm" className={DISCOUNT_TYPE_BADGE_CLASSES[row.discountType]}>
          {DISCOUNT_TYPE_LABELS[row.discountType]}
        </Badge>
      ),
    },
    {
      id: 'scope',
      header: 'Alcance',
      accessor: (row) => row.scope,
      cell: (_value, row) => (
        <Badge size="sm" className={SCOPE_BADGE_CLASSES[row.scope]}>
          {SCOPE_LABELS[row.scope]}
        </Badge>
      ),
    },
    {
      id: 'status',
      header: 'Estado',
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
      header: 'Inicio',
      accessor: (row) => row.startAt.toString(),
      cell: (_value, row) => (
        <span className="text-sm text-muted-foreground">{formatDate(row.startAt)}</span>
      ),
      sortable: true,
    },
    {
      id: 'endAt',
      header: 'Fin',
      accessor: (row) => row.endAt?.toString() ?? '',
      cell: (_value, row) => (
        <span className="text-sm text-muted-foreground">
          {row.endAt ? formatDate(row.endAt) : 'Sin fecha de fin'}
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
    <DataTable<SaleEventWithProducts>
      data={events}
      columns={columns}
      emptyMessage="No hay campañas para mostrar."
    />
  );
}
