import { prisma } from '@/lib/prisma';

export async function updateUserBannerData(userId: string, bannerUrl: string): Promise<void> {
  await prisma.user.update({
    where: { id: userId },
    data: { bannerUrl },
    select: { id: true },
  });
}
