/**
 * Get Branches Setup Status Data Function
 *
 * Pure database operation to fetch every active branch for a given store and
 * compute boolean flags indicating which setup sections are complete per
 * branch. Used to power the BranchSetupChecklist on the store dashboard —
 * covers the main branch and any secondary branches alike.
 */
import type { OpeningHours } from '@/features/stores/types/branch';
import type { BranchSetupStatus } from '@/features/stores/types/branch-setup.types';
import { prisma } from '@/lib/prisma';

export async function getBranchesSetupStatusData(
    storeId: string
): Promise<BranchSetupStatus[]> {
    const branches = await prisma.branch.findMany({
        where: { storeId, deletedAt: null },
        orderBy: [{ isMain: 'desc' }, { createdAt: 'asc' }],
        select: {
            id: true,
            name: true,
            isMain: true,
            phone: true,
            email: true,
            address: true,
            openingHours: true,
            storeId: true,
            store: {
                select: { logoUrl: true, coverImage: true },
            },
            _count: {
                select: {
                    paymentMethods: {
                        where: { isEnabled: true },
                    },
                },
            },
        },
    });

    return branches.map((branch) => {
        const openingHours = branch.openingHours as OpeningHours | null;

        const hasAddress = branch.address !== null;
        const hasContact = !(branch.phone === null && branch.email === null);
        const hasOpeningHours =
            openingHours !== null &&
            (openingHours.isOpen24Hours === true || openingHours.schedules.length > 0);
        const hasImages = !!(branch.store.logoUrl && branch.store.coverImage);
        const hasPaymentMethods = branch._count.paymentMethods > 0;

        return {
            branchId: branch.id,
            branchName: branch.name,
            isMain: branch.isMain,
            storeId: branch.storeId,
            hasAddress,
            hasOpeningHours,
            hasContact,
            hasImages,
            hasPaymentMethods,
            logoUrl: branch.store.logoUrl,
            coverImage: branch.store.coverImage,
        };
    });
}
