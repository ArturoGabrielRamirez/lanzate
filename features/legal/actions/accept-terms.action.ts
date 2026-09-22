'use server';

import { requireAuth } from '@/features/auth/utils';
import { actionWrapper } from '@/features/global/utils/action-wrapper';
import { formatSuccess } from '@/features/global/utils/format-response';
import { acceptTermsService } from '@/features/legal/services/accept-terms.service';
import { getLegalContentService } from '@/features/legal/services/get-legal-content.service';

export async function acceptTermsAction() {
    return actionWrapper(async () => {
        const { dbUser } = await requireAuth();

        const legalContent = await getLegalContentService('TERMS');
        const currentVersion = legalContent?.version ?? 1;

        await acceptTermsService(dbUser.id, currentVersion);

        return formatSuccess('Terms accepted', { version: currentVersion });
    });
}
