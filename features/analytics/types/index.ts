/**
 * Analytics Feature Types
 *
 * Centralized type definitions for the store analytics dashboard feature.
 * All component prop interfaces and data contracts live here.
 */

import type { ANALYTICS_PERIOD_PRESETS } from '@/features/analytics/constants/analytics-chart.constants';
import type { SerializedBranch } from '@/features/stores/types/branch';

import type React from 'react';


export type AnalyticsPeriodPreset = (typeof ANALYTICS_PERIOD_PRESETS)[number];

// ─── Data Contracts ───────────────────────────────────────────────────────────

/**
 * KPI snapshot for a single time period.
 * Revenue and AOV are plain numbers (Decimal fields serialized before returning).
 */
export interface AnalyticsKpis {
  revenue: number;
  completedOrders: number;
  aov: number;
  completionRate: number;
}

/**
 * A single time-bucketed revenue data point for the sales chart.
 */
export interface AnalyticsChartBucket {
  bucket: string;
  revenue: number;
}

/**
 * Top-selling product aggregation row.
 */
export interface AnalyticsTopProduct {
  productId: string;
  productName: string;
  imageUrl: string | null;
  totalUnits: number;
  totalRevenue: number;
}

/**
 * Revenue and order-count breakdown for a single sales channel.
 */
export interface AnalyticsChannelBreakdown {
  channel: string;
  orderCount: number;
  revenue: number;
}

/**
 * URL-state parameters mirroring the nuqs query params.
 */
export interface AnalyticsFiltersParams {
  period: string;
  dateFrom: string;
  dateTo: string;
  branchId: string;
}

/**
 * Resolved current + prior period KPIs returned from the data layer.
 */
export interface AnalyticsKpisResult {
  current: AnalyticsKpis;
  prior: AnalyticsKpis;
}

// ─── Internal Data Layer Types ────────────────────────────────────────────────

/** Raw row returned by the $queryRaw DATE_TRUNC query in get-analytics-chart.data.ts */
export interface RawAnalyticsChartRow {
  bucket: Date;
  revenue: unknown; // PostgreSQL SUM returns numeric; Prisma returns Decimal or BigInt
}

// ─── Utility Types ────────────────────────────────────────────────────────────

export interface PeriodDates {
  from: Date;
  to: Date;
  priorFrom: Date;
  priorTo: Date;
}

// ─── Data Layer Params ────────────────────────────────────────────────────────

export interface GetAnalyticsKpisParams {
  storeId: string;
  dateFrom: Date;
  dateTo: Date;
  priorFrom: Date;
  priorTo: Date;
  branchId?: string;
}

export interface GetAnalyticsChartParams {
  storeId: string;
  dateFrom: Date;
  dateTo: Date;
  branchId?: string;
  granularity: 'day' | 'week' | 'month';
}

export interface GetAnalyticsTopProductsParams {
  storeId: string;
  dateFrom: Date;
  dateTo: Date;
  branchId?: string;
}

export interface GetAnalyticsChannelBreakdownParams {
  storeId: string;
  dateFrom: Date;
  dateTo: Date;
  branchId?: string;
}

// ─── Component Prop Types ─────────────────────────────────────────────────────

export interface AnalyticsFiltersProps {
  branches: Pick<SerializedBranch, 'id' | 'name'>[];
  action?: React.ReactNode;
}

export interface AnalyticsKpiCardsProps {
  kpis: AnalyticsKpisResult;
}

export interface AnalyticsSalesChartProps {
  data: AnalyticsChartBucket[];
  granularity: 'day' | 'week' | 'month';
}

export interface AnalyticsTopProductsProps {
  products: AnalyticsTopProduct[];
}

export interface AnalyticsChannelBreakdownProps {
  channels: AnalyticsChannelBreakdown[];
}

export interface AnalyticsCsvExportProps {
  kpis: AnalyticsKpisResult;
  chartData: AnalyticsChartBucket[];
  subdomain: string;
  period: string;
}

/**
 * Props for the analytics page server component.
 */
export interface AnalyticsPageProps {
  params: Promise<{ subdomain: string; locale: string }>;
  searchParams: Promise<Record<string, string | string[] | undefined>>;
}
