/**
 * Get Main Branch Setup Status Data Function
 *
 * Pure database operation to fetch the main branch for a given store and
 * compute boolean flags indicating which setup sections are complete.
 * Used to power the BranchSetupChecklist on the store dashboard.
 */
import type { OpeningHours } from '@/features/stores/types/branch';
import type { MainBranchSetupStatus } from '@/features/stores/types/branch-setup.types';
import { prisma } from '@/lib/prisma';

export async function getMainBranchSetupStatusData(
    storeId: string
): Promise<MainBranchSetupStatus | null> {
    const branch = await prisma.branch.findFirst({
        where: { storeId, isMain: true, deletedAt: null },
        select: {
            id: true,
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

    if (!branch) return null;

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
        storeId: branch.storeId,
        hasAddress,
        hasOpeningHours,
        hasContact,
        hasImages,
        hasPaymentMethods,
        logoUrl: branch.store.logoUrl,
        coverImage: branch.store.coverImage,
    };
}
