/**
 * Get Branch For Edit Data Function
 *
 * Pure database operation to fetch a branch record by ID
 * for use in edit forms. Also includes the total branch count
 * for the store so the edit form can lock isMain when appropriate.
 */
import { Decimal } from '@prisma/client/runtime/client';

import type { BranchForEdit } from '@/features/stores/types/edit-branch-form.types';
import { prisma } from '@/lib/prisma';


export async function getBranchForEditData(branchId: string): Promise<BranchForEdit | null> {
    const branch = await prisma.branch.findUnique({
        where: { id: branchId },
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
            store: {
                select: {
                    _count: { select: { branches: true } },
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
                },
            },
        },
    });

    if (!branch) return null;

    const { store, paymentMethods, deliveryFlatRate, ...rest } = branch;
    return {
        ...rest,
        deliveryFlatRate: deliveryFlatRate ? Number(deliveryFlatRate as Decimal) : null,
        branchCount: store._count.branches,
        paymentMethods: paymentMethods.map((pm) => ({
            id: '',
            method: pm.method,
            customKey: pm.customKey,
            label: pm.label,
            isEnabled: pm.isEnabled,
            surchargeType: pm.surchargeType,
            surchargeValue: Number(pm.surchargeValue as Decimal),
        })),
    } as BranchForEdit;
}
