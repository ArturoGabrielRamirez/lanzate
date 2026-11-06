import { Bell, Package, ShoppingCart, TrendingDown, X } from 'lucide-react';

export const ALERT_DAYS_OF_WEEK = [0, 1, 2, 3, 4, 5, 6] as const;
export const ALERT_HOURS_OF_DAY = Array.from({ length: 24 }, (_, i) => i) as number[];

/**
 * The alerts the loading skeleton draws, in the order of the screen. `showsEmailField` marks the
 * one that starts switched on by default (new orders): its email field is open on a store that
 * never touched the settings, so the skeleton leaves room for it.
 */
export const ALERT_SKELETON_ITEMS = [
  { key: 'newOrder', icon: ShoppingCart, showsEmailField: true },
  { key: 'orderCancelled', icon: X, showsEmailField: false },
  { key: 'lowStock', icon: TrendingDown, showsEmailField: false },
  { key: 'dailySummary', icon: Package, showsEmailField: false },
  { key: 'weeklyReport', icon: Bell, showsEmailField: false },
] as const;
