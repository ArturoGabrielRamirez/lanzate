/**
 * Accept Terms Data Function
 *
 * Pure database operation to record the user's acceptance of a specific
 * legal terms version, when it happened and, if given, the birth date they declared.
 *
 * @param userId - The ID of the user accepting the terms
 * @param version - The version number they are accepting
 * @param birthDate - "YYYY-MM-DD" declared by the user; omitted when one is already saved
 * @returns The updated User record
 */
import { prisma } from '@/lib/prisma';

export async function acceptTermsData(userId: string, version: number, birthDate?: string) {
    const user = await prisma.user.update({
        where: { id: userId },
        data: {
            termsAcceptedVersion: version,
            termsAcceptedAt: new Date(),
            ...(birthDate ? { birthDate: new Date(`${birthDate}T00:00:00.000Z`) } : {}),
        },
    });

    return user;
}
