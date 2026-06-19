'use server';

import { redirect } from 'next/navigation';

import { requireAuth } from '@/features/auth/utils';
import { getLegalContentService } from '@/features/legal/services/get-legal-content.service';
import { acceptTermsService } from '@/features/legal/services/accept-terms.service';
import { actionWrapper } from '@/features/global/utils/action-wrapper';

/**
 * Accept Terms Server Action
 *
 * Records the authenticated user's acceptance of the current published
 * Terms & Conditions version, then redirects to the dashboard.
 *
 * Called from the accept-terms interstitial page.
 */
export async function acceptTermsAction() {
    return actionWrapper(async () => {
        const { dbUser } = await requireAuth();

        const legalContent = await getLegalContentService('TERMS');
        const currentVersion = legalContent?.version ?? 1;

        await acceptTermsService(dbUser.id, currentVersion);

        redirect('/dashboard');
    });
}
