import type { BranchPaymentMethodConfig } from '@/features/stores/types/branch-payment-methods.types';
import { prisma } from '@/lib/prisma';

export async function updateBranchPaymentMethodsData(
    branchId: string,
    methods: BranchPaymentMethodConfig[]
) {
    return prisma.$transaction(async (tx) => {
        await tx.branchPaymentMethod.deleteMany({ where: { branchId } });
        await tx.branchPaymentMethod.createMany({
            data: methods.filter((config) => config.isEnabled).map((config) => ({
                branchId,
                method: config.method,
                customKey: config.customKey ?? null,
                isEnabled: config.isEnabled,
                label: config.label ?? null,
                surchargeType: config.surchargeType,
                surchargeValue: config.surchargeValue,
            })),
        });
    });
}
