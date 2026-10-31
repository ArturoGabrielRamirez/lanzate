import { BRANCH_ERROR_MESSAGES } from '@/features/stores/constants/messages';
import type { BranchPaymentMethodConfig } from '@/features/stores/types/branch-payment-methods.types';
import { getKey, hasCollectionData } from '@/features/stores/utils/branch-payment-methods.utils';
import { prisma } from '@/lib/prisma';

import type { Prisma } from '@prisma/client';

/** Every editable column of a config — shared by update and create so neither drops a field (M15). */
function toPaymentMethodRowData(config: BranchPaymentMethodConfig) {
    return {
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
    } satisfies Prisma.BranchPaymentMethodUpdateInput;
}

/**
 * Saves a branch's payment methods without changing their IDs (M21).
 *
 * Each config is matched to its existing row by `customKey ?? method` (the
 * form's own key, getKey) and updated in place, so a storefront checkout that
 * is open with a method's id, and the order snapshot that points at it
 * (selectedPaymentMethod.branchPaymentMethodId), keep working after a save.
 * The `@@unique([branchId, method, customKey])` can't do this matching: Postgres
 * never treats two NULL customKeys as equal, and Prisma won't upsert on it.
 *
 * - A disabled method is kept with isEnabled false, so its alias/CBU/QR survive
 *   turning it off. Readers already filter on isEnabled.
 * - A fixed method that was never saved and comes disabled with no collection
 *   data isn't created — there's nothing to keep.
 * - Rows not in `methods` (a custom method the user removed) are deleted.
 *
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

        const existing = await tx.branchPaymentMethod.findMany({
            where: { branchId },
            select: { id: true, method: true, customKey: true },
        });
        const existingIdByKey = new Map(existing.map((row) => [row.customKey ?? row.method, row.id]));
        const keptIds = new Set<string>();

        for (const config of methods) {
            const data = toPaymentMethodRowData(config);
            const id = existingIdByKey.get(getKey(config));
            if (id) {
                keptIds.add(id);
                await tx.branchPaymentMethod.update({ where: { id }, data });
            } else if (config.isEnabled || config.customKey || hasCollectionData(config)) {
                await tx.branchPaymentMethod.create({
                    data: { branchId, method: config.method, customKey: config.customKey ?? null, ...data },
                });
            }
        }

        const removedIds = existing.filter((row) => !keptIds.has(row.id)).map((row) => row.id);
        if (removedIds.length > 0) {
            await tx.branchPaymentMethod.deleteMany({ where: { branchId, id: { in: removedIds } } });
        }
    });
}
