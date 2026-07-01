import { prisma } from '@/lib/prisma';

export async function updateUserAvatarData(userId: string, avatarUrl: string): Promise<void> {
  await prisma.user.update({
    where: { id: userId },
    data: { avatarUrl },
    select: { id: true },
  });
}
