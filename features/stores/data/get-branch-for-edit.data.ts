/**
 * Get Branch For Edit Data Function
 *
 * Pure database operation to fetch a branch record by ID
 * for use in edit forms. Also includes the total branch count
 * for the store so the edit form can lock isMain when appropriate.
 */
import { type Decimal } from '@prisma/client/runtime/client';

import type { BranchForEdit } from '@/features/stores/types/edit-branch-form.types';
import { prisma } from '@/lib/prisma';


export async function getBranchForEditData(branchId: string): Promise<BranchForEdit | null> {
    const branch = await prisma.branch.findUnique({
        where: { id: branchId, deletedAt: null },
        select: {
            id: true,
            name: true,
            phone: true,
            email: true,
            address: true,
            openingHours: true,
            isMain: true,
            storeId: true,
            supportsDelivery: true,
            supportsPickup: true,
            deliveryFlatRate: true,
            deliveryFreeAbove: true,
            store: {
                select: {
                    _count: { select: { branches: { where: { deletedAt: null } } } },
                },
            },
            paymentMethods: {
                select: {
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

    if (!branch) return null;

    const { store, paymentMethods, deliveryFlatRate, deliveryFreeAbove, ...rest } = branch;
    return {
        ...rest,
        deliveryFlatRate: deliveryFlatRate ? Number(deliveryFlatRate as Decimal) : null,
        deliveryFreeAbove: deliveryFreeAbove ? Number(deliveryFreeAbove as Decimal) : null,
        branchCount: store._count.branches,
        paymentMethods: paymentMethods.map((pm) => ({
            id: '',
            method: pm.method,
            customKey: pm.customKey,
            label: pm.label,
            isEnabled: pm.isEnabled,
            surchargeType: pm.surchargeType,
            surchargeValue: Number(pm.surchargeValue as Decimal),
            alias: pm.alias ?? null,
            cbu: pm.cbu ?? null,
            bank: pm.bank ?? null,
            accountHolder: pm.accountHolder ?? null,
            cuit: pm.cuit ?? null,
            aliasMp: pm.aliasMp ?? null,
            paymentLink: pm.paymentLink ?? null,
            internalNote: pm.internalNote ?? null,
            cardBrands: JSON.parse(pm.cardBrands ?? 'null') ?? null,
            qrImageUrl: pm.qrImageUrl ?? null,
            posShowCollectionCard: pm.posShowCollectionCard,
            posShowShareButtons: pm.posShowShareButtons,
            posShowQr: pm.posShowQr,
            posShowBrands: pm.posShowBrands,
            showInStorefront: pm.showInStorefront,
        })),
    } as BranchForEdit;
}
