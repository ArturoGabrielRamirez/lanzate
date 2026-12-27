/**
 * Accept Terms Service
 *
 * Business logic for recording a user's acceptance of the current terms
 * version. Delegates to the data layer.
 *
 * @param userId - The ID of the user accepting the terms
 * @param version - The version number they are accepting
 * @param birthDate - "YYYY-MM-DD" declared by the user, already checked as 18+
 * @returns The updated User record
 */
import { acceptTermsData } from '@/features/legal/data/accept-terms.data';

export async function acceptTermsService(userId: string, version: number, birthDate?: string) {
    return acceptTermsData(userId, version, birthDate);
}
