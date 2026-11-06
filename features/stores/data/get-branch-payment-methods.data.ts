/**
 * Get Branch Payment Methods Data Function
 *
 * Pure database operation to fetch the enabled payment method configurations
 * for a given branch. Decimal fields are serialized to number before returning.
 */
import type { BranchPaymentMethodRow } from '@/features/stores/types/branch-payment-methods.types';
import { prisma } from '@/lib/prisma';

export async function getBranchPaymentMethodsData(
    branchId: string,
    enabledOnly = true
): Promise<BranchPaymentMethodRow[]> {
    const records = await prisma.branchPaymentMethod.findMany({
        where: enabledOnly ? { branchId, isEnabled: true } : { branchId },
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
    });

    return records.map((record) => ({
        id: record.id,
        method: record.method,
        customKey: record.customKey,
        label: record.label,
        isEnabled: record.isEnabled,
        surchargeType: record.surchargeType,
        surchargeValue: Number(record.surchargeValue),
        alias: record.alias ?? null,
        cbu: record.cbu ?? null,
        bank: record.bank ?? null,
        accountHolder: record.accountHolder ?? null,
        cuit: record.cuit ?? null,
        aliasMp: record.aliasMp ?? null,
        paymentLink: record.paymentLink ?? null,
        internalNote: record.internalNote ?? null,
        // Advanced fields — parse cardBrands JSON string back to array
        cardBrands: JSON.parse(record.cardBrands ?? 'null') ?? null,
        qrImageUrl: record.qrImageUrl ?? null,
        posShowCollectionCard: record.posShowCollectionCard,
        posShowShareButtons: record.posShowShareButtons,
        posShowQr: record.posShowQr,
        posShowBrands: record.posShowBrands,
        showInStorefront: record.showInStorefront,
    }));
}
