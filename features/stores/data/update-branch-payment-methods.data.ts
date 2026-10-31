import { BRANCH_ERROR_MESSAGES } from '@/features/stores/constants/messages';
import type { BranchPaymentMethodConfig } from '@/features/stores/types/branch-payment-methods.types';
import { prisma } from '@/lib/prisma';

/**
 * Verifies branchId actually belongs to storeId before touching anything —
 * the caller only proved permission over storeId (requireStoreAccessForAction),
 * never that branchId is one of that store's own branches. Without this, a
 * valid owner/employee could submit a foreign branchId and overwrite another
 * store's collection methods (alias/CBU/CUIT/MP link) — see docs/branch-create.md #68.
 */
export async function updateBranchPaymentMethodsData(
    branchId: string,
    storeId: string,
    methods: BranchPaymentMethodConfig[]
) {
    return prisma.$transaction(async (tx) => {
        const branch = await tx.branch.findFirst({ where: { id: branchId, storeId }, select: { id: true } });
        if (!branch) throw new Error(BRANCH_ERROR_MESSAGES.NOT_FOUND);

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
                // Was never saved before (M15): every save reset it to the DB default
                showInStorefront: config.showInStorefront ?? true,
            })),
        });
    });
}
