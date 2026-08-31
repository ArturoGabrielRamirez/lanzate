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
    const filename = `analytics-${subdomain}-${period}-${today}.xls`;

    // Format ISO bucket dates as DD/MM/YYYY for readability
    const formatBucket = (iso: string) => {
      const d = new Date(iso);
      if (isNaN(d.getTime())) return iso;
      const dd = String(d.getUTCDate()).padStart(2, '0');
      const mm = String(d.getUTCMonth() + 1).padStart(2, '0');
      const yyyy = d.getUTCFullYear();
      return `${dd}/${mm}/${yyyy}`;
    };

    // SpreadsheetML — real XML-based XLS format; Excel opens without format-mismatch warning
    const cell = (value: string, type: 'String' | 'Number' = 'String', bold = false) =>
      `<Cell${bold ? ' ss:StyleID="H"' : ''}><Data ss:Type="${type}">${value}</Data></Cell>`;
    const numCell = (value: number | string) => cell(String(value), 'Number');

    const xml = `<?xml version="1.0" encoding="UTF-8"?>
<?mso-application progid="Excel.Sheet"?>
<Workbook xmlns="urn:schemas-microsoft-com:office:spreadsheet"
          xmlns:ss="urn:schemas-microsoft-com:office:spreadsheet">
  <Styles>
    <Style ss:ID="H"><Font ss:Bold="1"/></Style>
  </Styles>
  <Worksheet ss:Name="Analytics">
    <Table>
      <Column ss:Width="80"/>
      <Column ss:Width="200"/>
      <Column ss:Width="130"/>
      <Row>${cell('Tipo', 'String', true)}${cell('Campo', 'String', true)}${cell('Valor', 'String', true)}</Row>
      <Row>${cell('KPI')}${cell('Ingresos Totales')}${numCell(kpis.current.revenue)}</Row>
      <Row>${cell('KPI')}${cell('Órdenes Completadas')}${numCell(kpis.current.completedOrders)}</Row>
      <Row>${cell('KPI')}${cell('Ticket Promedio')}${numCell(kpis.current.aov.toFixed(2))}</Row>
      <Row>${cell('KPI')}${cell('Tasa de Completación')}${cell(`${kpis.current.completionRate.toFixed(2)}%`)}</Row>
      <Row>${cell('KPI')}${cell('Ingresos (período anterior)')}${numCell(kpis.prior.revenue)}</Row>
      <Row>${cell('KPI')}${cell('Órdenes (período anterior)')}${numCell(kpis.prior.completedOrders)}</Row>
      <Row><Cell ss:Index="1"><Data ss:Type="String"></Data></Cell></Row>
      <Row>${cell('Serie', 'String', true)}${cell('Fecha', 'String', true)}${cell('Ingresos', 'String', true)}</Row>
      ${chartData.map((r) => `<Row>${cell('Ventas')}${cell(formatBucket(r.bucket))}${numCell(r.revenue)}</Row>`).join('\n      ')}
    </Table>
  </Worksheet>
</Workbook>`;

    const blob = new Blob([xml], { type: 'application/vnd.ms-excel' });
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
