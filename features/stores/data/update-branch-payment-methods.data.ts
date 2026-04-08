/**
 * Update Branch Payment Methods Data Function
 *
 * Pure database operation to upsert payment method configurations for a branch.
 * Uses a transaction to atomically process all method upserts.
 * Keyed on the (branchId, method) unique constraint.
 */
import { prisma } from '@/lib/prisma';
import type { BranchPaymentMethodConfig } from '@/features/stores/types/branch-payment-methods.types';

export async function updateBranchPaymentMethodsData(
    branchId: string,
    methods: BranchPaymentMethodConfig[]
) {
    return prisma.$transaction(
        methods.map((config) =>
            prisma.branchPaymentMethod.upsert({
                where: {
                    branchId_method_customKey: {
                        branchId,
                        method: config.method,
                        customKey: config.customKey ?? null,
                    },
                },
                create: {
                    branchId,
                    method: config.method,
                    customKey: config.customKey ?? null,
                    isEnabled: config.isEnabled,
                    label: config.label ?? null,
                    surchargeType: config.surchargeType,
                    surchargeValue: config.surchargeValue,
                },
                update: {
                    isEnabled: config.isEnabled,
                    label: config.label ?? null,
                    surchargeType: config.surchargeType,
                    surchargeValue: config.surchargeValue,
                    updatedAt: new Date(),
                },
            })
        )
    );
}
