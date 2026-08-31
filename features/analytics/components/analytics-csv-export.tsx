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

  const handleExport = () => {
    const today = new Date().toISOString().slice(0, 10);
    const filename = `analytics-${subdomain}-${period}-${today}.csv`;

    // Build CSV content
    const lines: string[] = [
      // Header
      'Tipo,Campo,Valor',
      // KPI summary rows
      `KPI,Ingresos Totales,${kpis.current.revenue}`,
      `KPI,Órdenes Completadas,${kpis.current.completedOrders}`,
      `KPI,Ticket Promedio,${kpis.current.aov.toFixed(2)}`,
      `KPI,Tasa de Completación,${kpis.current.completionRate.toFixed(2)}%`,
      `KPI,Ingresos (período anterior),${kpis.prior.revenue}`,
      `KPI,Órdenes (período anterior),${kpis.prior.completedOrders}`,
      // Separator
      '',
      // Chart data header
      'Serie,Fecha,Ingresos',
      // Chart data rows
      ...chartData.map((row) => `Ventas,${row.bucket},${row.revenue}`),
    ];

    const csvString = lines.join('\n');
    const blob = new Blob([csvString], { type: 'text/csv;charset=utf-8;' });
    const url = URL.createObjectURL(blob);

    const link = document.createElement('a');
    link.href = url;
    link.setAttribute('download', filename);
    document.body.appendChild(link);
    link.click();
    document.body.removeChild(link);

    // Clean up object URL
    setTimeout(() => URL.revokeObjectURL(url), 100);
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
