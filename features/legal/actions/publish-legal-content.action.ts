'use server';

import { revalidatePath } from 'next/cache';

import { requireAuth } from '@/features/auth/utils';
import { actionWrapper } from '@/features/global/utils/action-wrapper';
import { formatError, formatSuccess } from '@/features/global/utils/format-response';
import { LANZATE_AGENTS } from '@/features/layout/constants/lanzate-agents';
import { LEGAL_MESSAGES } from '@/features/legal/constants/messages';
import { getLegalContentData } from '@/features/legal/data/get-legal-content.data';
import { publishLegalContentSchema } from '@/features/legal/schemas/publish-legal-content.schema';
import { publishLegalContentService } from '@/features/legal/services/publish-legal-content.service';
import type { PublishLegalContentInput } from '@/features/legal/types/legal-content.types';

export async function publishLegalContentAction(input: PublishLegalContentInput) {
    return actionWrapper(async () => {
        // Auth guard — only Lanzate agents can publish
        const { dbUser } = await requireAuth();
        if (!LANZATE_AGENTS.includes(dbUser.email)) {
            return formatError('No tenés permisos para publicar documentos legales.');
        }

        const { docType, content } = await publishLegalContentSchema.validate(input, {
            abortEarly: true,
            stripUnknown: true,
        });

        await publishLegalContentService(docType, content);

        // Revalidate the public legal pages and the private layout gate
        const pathMap: Record<string, string> = {
            TERMS: '/terms-and-conditions',
            PRIVACY: '/privacy-policy',
            COOKIES: '/cookies',
        };
        if (pathMap[docType]) {
            revalidatePath(pathMap[docType]);
        }
        // Revalidate the private layout so the re-acceptance check re-runs
        revalidatePath('/', 'layout');

        return formatSuccess(LEGAL_MESSAGES.PUBLISH_SUCCESS, null);
    });
}
