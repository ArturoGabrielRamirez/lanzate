import type { BranchPaymentMethodRow } from '@/features/stores/types/branch-payment-methods.types';
import { prisma } from '@/lib/prisma';

export async function getMainBranchPaymentMethodsData(storeId: string): Promise<BranchPaymentMethodRow[]> {
    const branch = await prisma.branch.findFirst({
        where: { storeId, isMain: true, deletedAt: null },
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
                    alias: true,
                    cbu: true,
                    bank: true,
                    accountHolder: true,
                    cuit: true,
                    aliasMp: true,
                    paymentLink: true,
                    internalNote: true,
                    // Advanced fields (payment-methods-advanced spec)
                    cardBrands: true,
                    qrImageUrl: true,
                    posShowCollectionCard: true,
                    posShowShareButtons: true,
                    posShowQr: true,
                    posShowBrands: true,
                    showInStorefront: true,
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
        alias: pm.alias ?? null,
        cbu: pm.cbu ?? null,
        bank: pm.bank ?? null,
        accountHolder: pm.accountHolder ?? null,
        cuit: pm.cuit ?? null,
        aliasMp: pm.aliasMp ?? null,
        paymentLink: pm.paymentLink ?? null,
        internalNote: pm.internalNote ?? null,
        // Advanced fields — parse cardBrands JSON string back to array
        cardBrands: JSON.parse(pm.cardBrands ?? 'null') ?? null,
        qrImageUrl: pm.qrImageUrl ?? null,
        posShowCollectionCard: pm.posShowCollectionCard,
        posShowShareButtons: pm.posShowShareButtons,
        posShowQr: pm.posShowQr,
        posShowBrands: pm.posShowBrands,
        showInStorefront: pm.showInStorefront,
    }));
}
