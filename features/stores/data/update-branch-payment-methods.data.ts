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
                // Collection data — normalize empty strings to null
                alias: config.alias?.trim() || null,
                cbu: config.cbu?.trim() || null,
                bank: config.bank?.trim() || null,
                accountHolder: config.accountHolder?.trim() || null,
                cuit: config.cuit?.trim() || null,
                aliasMp: config.aliasMp?.trim() || null,
                paymentLink: config.paymentLink?.trim() || null,
                internalNote: config.internalNote?.trim() || null,
                // Advanced fields (payment-methods-advanced spec)
                cardBrands: config.cardBrands?.length
                    ? JSON.stringify(config.cardBrands)
                    : null,
                qrImageUrl: config.qrImageUrl?.trim() || null,
                posShowCollectionCard: config.posShowCollectionCard ?? true,
                posShowShareButtons: config.posShowShareButtons ?? true,
                posShowQr: config.posShowQr ?? true,
                posShowBrands: config.posShowBrands ?? true,
            })),
        });
    });
}
