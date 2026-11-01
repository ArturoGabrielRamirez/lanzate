import { ANALYTICS_TOP_PRODUCTS_LIMIT } from '@/features/analytics/constants/analytics-top-products.constants';

/** KPI cards at the top of the analytics page (revenue, orders, average ticket, completion rate). */
export const ANALYTICS_SKELETON_KPI_CARDS = 4;

/** Period buttons (7 days, 30 days, 90 days, year, all time, custom). */
export const ANALYTICS_SKELETON_PERIOD_BUTTONS = 6;

/** Ranked rows of the top products card (as many as the card ranks at most) and channel tiles (POS and online). */
export const ANALYTICS_SKELETON_TOP_PRODUCT_ROWS = ANALYTICS_TOP_PRODUCTS_LIMIT;
export const ANALYTICS_SKELETON_CHANNELS = 2;

/** Bars of the sales chart placeholder. */
export const ANALYTICS_SKELETON_CHART_BARS = 7;
