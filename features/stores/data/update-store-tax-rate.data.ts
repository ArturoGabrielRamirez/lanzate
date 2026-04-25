import { prisma } from '@/lib/prisma';

export async function updateStoreTaxRateData(storeId: string, taxRate: number): Promise<number> {
    const store = await prisma.store.update({
        where: { id: storeId },
        data: { taxRate },
        select: { taxRate: true },
    });

    return store.taxRate.toNumber();
}
