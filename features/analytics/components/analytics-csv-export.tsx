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
    // .xls extension: Excel opens HTML tables natively and respects column widths
    const filename = `analytics-${subdomain}-${period}-${today}.xls`;

    const row = (cells: string[]) =>
      `<tr>${cells.map((c) => `<td>${c}</td>`).join('')}</tr>`;
    const header = (cells: string[]) =>
      `<tr>${cells.map((c) => `<th style="font-weight:bold">${c}</th>`).join('')}</tr>`;

    const html = `
<html xmlns:x="urn:schemas-microsoft-com:office:excel">
<head><meta charset="UTF-8"></head>
<body>
<table border="1" style="border-collapse:collapse;font-family:Arial,sans-serif;font-size:11pt">
  <colgroup>
    <col style="width:80pt">
    <col style="width:220pt">
    <col style="width:130pt">
  </colgroup>
  <thead>
    ${header(['Tipo', 'Campo', 'Valor'])}
  </thead>
  <tbody>
    ${row(['KPI', 'Ingresos Totales', String(kpis.current.revenue)])}
    ${row(['KPI', 'Órdenes Completadas', String(kpis.current.completedOrders)])}
    ${row(['KPI', 'Ticket Promedio', kpis.current.aov.toFixed(2)])}
    ${row(['KPI', 'Tasa de Completación', `${kpis.current.completionRate.toFixed(2)}%`])}
    ${row(['KPI', 'Ingresos (período anterior)', String(kpis.prior.revenue)])}
    ${row(['KPI', 'Órdenes (período anterior)', String(kpis.prior.completedOrders)])}
    <tr><td colspan="3"></td></tr>
    ${header(['Serie', 'Fecha', 'Ingresos'])}
    ${chartData.map((r) => row(['Ventas', r.bucket, String(r.revenue)])).join('\n    ')}
  </tbody>
</table>
</body>
</html>`;

    const blob = new Blob(['﻿' + html], { type: 'application/vnd.ms-excel' });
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
