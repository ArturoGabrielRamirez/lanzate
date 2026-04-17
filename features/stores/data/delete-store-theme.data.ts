import { prisma } from '@/lib/prisma';

export async function deleteStoreThemeData(themeId: string): Promise<void> {
    await prisma.storeTheme.delete({
        where: { id: themeId },
    });
}
