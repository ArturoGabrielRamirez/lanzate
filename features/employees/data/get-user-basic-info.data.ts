import { prisma } from '@/features/core';

export async function getUserBasicInfoData(
  userId: string,
): Promise<{ id: string; email: string; displayName: string | null; username: string } | null> {
  return prisma.user.findUnique({
    where: { id: userId },
    select: { id: true, email: true, displayName: true, username: true },
  });
}
