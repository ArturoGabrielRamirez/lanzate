import { eachDayOfInterval, format, startOfDay, subDays } from 'date-fns';
import { cache } from 'react';

import type { ProductSalesStats } from '@/features/products/types/product-sales.types';
import { prisma } from '@/lib/prisma';

export const getProductSalesStatsData = cache(
  async (productId: string, storeId: string): Promise<ProductSalesStats> => {
    const now = new Date();
    const currentStart = startOfDay(subDays(now, 6));
    const previousStart = startOfDay(subDays(now, 13));

    const [currentItems, previousItems, lifetimeTotals] = await Promise.all([
      prisma.orderItem.findMany({
        where: {
          productId,
          order: {
            storeId,
            lifecycleStatus: 'COMPLETED',
            createdAt: { gte: currentStart },
          },
        },
        select: {
          quantity: true,
          lineTotal: true,
          order: { select: { createdAt: true } },
        },
      }),
      prisma.orderItem.findMany({
        where: {
          productId,
          order: {
            storeId,
            lifecycleStatus: 'COMPLETED',
            createdAt: { gte: previousStart, lt: currentStart },
          },
        },
        select: { lineTotal: true },
      }),
      // Everything sold so far, for the "total" rows of the side card
      prisma.orderItem.aggregate({
        where: { productId, order: { storeId, lifecycleStatus: 'COMPLETED' } },
        _sum: { quantity: true, lineTotal: true },
      }),
    ]);

    const interval = eachDayOfInterval({ start: currentStart, end: now });

    const byDay = new Map<string, { revenue: number; units: number }>();
    for (const day of interval) {
      byDay.set(format(day, 'yyyy-MM-dd'), { revenue: 0, units: 0 });
    }

    for (const item of currentItems) {
      const key = format(item.order.createdAt, 'yyyy-MM-dd');
      const entry = byDay.get(key);
      if (entry) {
        entry.revenue += Number(item.lineTotal);
        entry.units += item.quantity;
      }
    }

    const days = interval.map((day) => {
      const key = format(day, 'yyyy-MM-dd');
      const entry = byDay.get(key)!;
      return {
        date: format(day, 'yyyy-MM-dd'),
        revenue: entry.revenue,
        units: entry.units,
      };
    });

    const totalRevenue = days.reduce((sum, d) => sum + d.revenue, 0);
    const totalUnits = days.reduce((sum, d) => sum + d.units, 0);
    const previousRevenue = previousItems.reduce((sum, i) => sum + Number(i.lineTotal), 0);

    const revenueChangePct =
      previousRevenue > 0
        ? ((totalRevenue - previousRevenue) / previousRevenue) * 100
        : null;

    const lifetime = {
      units: lifetimeTotals._sum.quantity ?? 0,
      revenue: Number(lifetimeTotals._sum.lineTotal ?? 0),
    };

    return { days, totalRevenue, totalUnits, revenueChangePct, lifetime };
  },
);
