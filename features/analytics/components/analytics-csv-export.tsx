"use client";

import { Download } from 'lucide-react';
import { useTranslations } from 'next-intl';

import type { AnalyticsCsvExportProps } from '@/features/analytics/types';
import { Button } from '@/features/global/components/button/button';

/**
 * Analytics CSV Export
 *
 * Client component — serializes the already-fetched KPI and chart data to CSV
 * and triggers a browser download without any server roundtrip.
 *
 * Filename format: analytics-{subdomain}-{period}-{YYYY-MM-DD}.csv
 * Columns: KPI summary rows prepended, then Date / Revenue chart series.
 */
export function AnalyticsCsvExport({ kpis, chartData, subdomain, period }: AnalyticsCsvExportProps) {
  const t = useTranslations('store.analytics');

  const handleExport = async () => {
    const today = new Date().toISOString().slice(0, 10);
    const filename = `analytics-${subdomain}-${period}-${today}.xlsx`;

    // Format ISO bucket dates as DD/MM/YYYY
    const formatBucket = (iso: string) => {
      const d = new Date(iso);
      if (isNaN(d.getTime())) return iso;
      const dd = String(d.getUTCDate()).padStart(2, '0');
      const mm = String(d.getUTCMonth() + 1).padStart(2, '0');
      return `${dd}/${mm}/${d.getUTCFullYear()}`;
    };

    // Dynamic import so SheetJS doesn't bloat the initial bundle
    const XLSX = await import('xlsx');

    // Argentine locale: thousands → '.' decimal → ','  e.g. 110.120,00
    const fmtMoney = (n: number) =>
      n.toLocaleString('es-AR', { minimumFractionDigits: 2, maximumFractionDigits: 2 });

    const kpiRows = [
      ['Tipo', 'Campo', 'Valor'],
      ['KPI', 'Ingresos Totales', fmtMoney(kpis.current.revenue)],
      ['KPI', 'Órdenes Completadas', kpis.current.completedOrders],
      ['KPI', 'Ticket Promedio', fmtMoney(kpis.current.aov)],
      ['KPI', 'Tasa de Completación', `${kpis.current.completionRate.toFixed(2)}%`],
      ['KPI', 'Ingresos (período anterior)', fmtMoney(kpis.prior.revenue)],
      ['KPI', 'Órdenes (período anterior)', kpis.prior.completedOrders],
      [],
      ['Serie', 'Fecha', 'Ingresos'],
      ...chartData.map((r) => ['Ventas', formatBucket(r.bucket), fmtMoney(r.revenue)]),
    ];

    const ws = XLSX.utils.aoa_to_sheet(kpiRows);
    // Column widths: Tipo=12, Campo=30, Valor=18
    ws['!cols'] = [{ wch: 12 }, { wch: 30 }, { wch: 18 }];

    const wb = XLSX.utils.book_new();
    XLSX.utils.book_append_sheet(wb, ws, 'Analytics');
    XLSX.writeFile(wb, filename);
  };

  return (
    <Button
      type="button"
      variant="outline"
      size="sm"
      onClick={handleExport}
      className="gap-1.5"
      aria-label={t('export.button')}
    >
      <Download className="size-3.5" />
      {t('export.button')}
    </Button>
  );
}
