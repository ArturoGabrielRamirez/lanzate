import { attachEntityNamesData } from '@/features/activity-log/data/attach-entity-names.data';
import type { GetBranchActivityLogsInput, GetBranchActivityLogsResult } from '@/features/stores/types/branch-detail.types';
import { prisma } from '@/lib/prisma';

export async function getBranchActivityLogsData({
  branchId,
  storeId,
  page = 1,
  pageSize = 5,
}: GetBranchActivityLogsInput): Promise<GetBranchActivityLogsResult> {
  const skip = (page - 1) * pageSize;

  const branchOrderIds = await prisma.order.findMany({
    where: { branchId, storeId },
    select: { id: true },
  });

  const orderIds = branchOrderIds.map((order) => order.id);
  const where = {
    storeId,
    OR: [
      { entityType: 'BRANCH', entityId: branchId },
      ...(orderIds.length > 0
        ? [{ entityType: 'ORDER', entityId: { in: orderIds } }]
        : []),
    ],
  };

  const [entries, total] = await Promise.all([
    prisma.activityLog.findMany({
      where,
      orderBy: { createdAt: 'desc' },
      skip,
      take: pageSize,
      include: {
        user: {
          select: {
            email: true,
            username: true,
            isAnonymized: true,
          },
        },
      },
    }),
    prisma.activityLog.count({ where }),
  ]);

  return { entries: await attachEntityNamesData(entries), total, page, pageSize };
}
