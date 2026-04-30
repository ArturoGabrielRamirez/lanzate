import type { DaySales } from "@/features/products/types/product-sales.types";

export function buildPlaceholderDays(): DaySales[] {
  return Array.from({ length: 7 }, (_, i) => {
    const d = new Date();
    d.setDate(d.getDate() - (6 - i));

    return { date: d.toISOString().slice(0, 10), revenue: 0, units: 0 };
  });
}
