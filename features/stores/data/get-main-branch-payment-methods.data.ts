import type { BranchPaymentMethodRow } from '@/features/stores/types/branch-payment-methods.types';
import { prisma } from '@/lib/prisma';

export async function getMainBranchPaymentMethodsData(storeId: string): Promise<BranchPaymentMethodRow[]> {
    const branch = await prisma.branch.findFirst({
        where: { storeId, isMain: true },
        select: {
            paymentMethods: {
                where: { isEnabled: true },
                select: {
                    id: true,
                    method: true,
                    customKey: true,
                    label: true,
                    isEnabled: true,
                    surchargeType: true,
                    surchargeValue: true,
                },
            },
        },
    });

    if (!branch) return [];

    return branch.paymentMethods.map((pm) => ({
        id: pm.id,
        method: pm.method,
        customKey: pm.customKey,
        label: pm.label,
        isEnabled: pm.isEnabled,
        surchargeType: pm.surchargeType,
        surchargeValue: Number(pm.surchargeValue),
    }));
}
