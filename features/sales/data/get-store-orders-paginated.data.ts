import { ORDER_DEFAULT_PAGE_SIZE } from '@/features/sales/constants';
import type { GetOrdersFilters, PaginatedOrders } from '@/features/sales/types/order-listing.types';
import { getOfflineSaleInfo } from '@/features/sales/utils/offline-sale-info'
import { prisma } from '@/lib/prisma';

import type { Prisma } from '@prisma/client';

export async function getStoreOrdersPaginatedData(
  filters: GetOrdersFilters
): Promise<PaginatedOrders> {
  const page = filters.page ?? 1;
  const pageSize = filters.pageSize ?? ORDER_DEFAULT_PAGE_SIZE;
  const skip = (page - 1) * pageSize;
  const sortBy = filters.sortBy ?? 'createdAt';
  const sortOrder = filters.sortOrder ?? 'desc';

  const where: Prisma.OrderWhereInput = {
    storeId: filters.storeId,
  };

  if (filters.lifecycleStatus) {
    where.lifecycleStatus = filters.lifecycleStatus as Prisma.EnumOrderLifecycleStatusFilter;
  }

  if (filters.channel) {
    where.channel = filters.channel as Prisma.EnumOrderChannelFilter;
  }

  if (filters.paymentStatus) {
    where.paymentStatus = filters.paymentStatus as Prisma.EnumOrderPaymentStatusFilter;
  }

  if (filters.dateFrom || filters.dateTo) {
    where.createdAt = {};
    if (filters.dateFrom) {
      const d = new Date(filters.dateFrom);
      if (!isNaN(d.getTime())) (where.createdAt as Prisma.DateTimeFilter).gte = d;
    }
    if (filters.dateTo) {
      const d = new Date(filters.dateTo);
      if (!isNaN(d.getTime())) (where.createdAt as Prisma.DateTimeFilter).lte = d;
    }
  }

  if (filters.search) {
    const saleNumberParsed = parseInt(filters.search, 10);
    where.OR = [
      { customerName: { contains: filters.search, mode: 'insensitive' } },
      { customerPhone: { contains: filters.search, mode: 'insensitive' } },
      ...(Number.isFinite(saleNumberParsed) ? [{ saleNumber: saleNumberParsed }] : []),
    ];
  }

  const orderBy: Prisma.OrderOrderByWithRelationInput = { [sortBy]: sortOrder };

  const [total, data] = await Promise.all([
    prisma.order.count({ where }),
    prisma.order.findMany({
      where,
      skip,
      take: pageSize,
      orderBy,
      include: {
        branch: { select: { name: true } },
        fulfillments: { select: { status: true }, take: 1 },
        items: { select: { quantity: true } },
        // CREATED event carries the offline-sale warnings (metadata.offline)
        events: { where: { type: 'CREATED' }, select: { type: true, metadata: true, createdAt: true }, take: 1 },
        _count: { select: { items: true } },
      },
    }),
  ]);

  const totalPages = Math.ceil(total / pageSize);

  const serializedData = data.map((order) => ({
    id: order.id,
    saleNumber: order.saleNumber,
    channel: order.channel,
    lifecycleStatus: order.lifecycleStatus,
    paymentStatus: order.paymentStatus,
    customerName: order.customerName,
    total: order.total.toNumber(),
    currency: order.currency,
    placedAt: order.placedAt?.toISOString() ?? null,
    createdAt: order.createdAt.toISOString(),
    itemCount: order._count.items,
    unitCount: order.items.reduce((sum, item) => sum + item.quantity, 0),
    paidTotal: order.paidTotal.toNumber(),
    customerPhone: order.customerPhone,
    customerEmail: order.customerEmail,
    fulfillmentStatus: order.fulfillments[0]?.status ?? null,
    branchName: order.branch?.name ?? null,
    hasOfflineWarnings: (getOfflineSaleInfo(order.events)?.warnings.length ?? 0) > 0,
  }));

  return {
    data: serializedData,
    total,
    page,
    pageSize,
    totalPages,
  };
}
