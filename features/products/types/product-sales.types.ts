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
};
