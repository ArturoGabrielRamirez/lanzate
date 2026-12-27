export type DaySales = {
  date: string;
  revenue: number;
  units: number;
};

export type ProductSalesStats = {
  days: DaySales[];
  totalRevenue: number;
  totalUnits: number;
  revenueChangePct: number | null;
  /** Everything sold so far (completed orders), not only the last 7 days. */
  lifetime: { units: number; revenue: number };
};

/** A row of the sales block under the chart of the product side card. */
export type ProductSalesRow = {
  key: 'weekUnits' | 'weekRevenue' | 'totalUnits' | 'totalRevenue';
  label: string;
  value: string;
  /** Greys the value: nothing sold. */
  muted?: boolean;
};
