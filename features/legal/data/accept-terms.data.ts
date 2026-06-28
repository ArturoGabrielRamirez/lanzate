/**
 * Accept Terms Data Function
 *
 * Pure database operation to record the user's acceptance of a specific
 * legal terms version.
 *
 * @param userId - The ID of the user accepting the terms
 * @param version - The version number they are accepting
 * @returns The updated User record
 */
import { prisma } from '@/lib/prisma';

export async function acceptTermsData(userId: string, version: number) {
    const user = await prisma.user.update({
        where: { id: userId },
        data: { termsAcceptedVersion: version },
    });

    return user;
}
