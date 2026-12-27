'use server';

import { requireAuth } from '@/features/auth/utils';
import { actionWrapper } from '@/features/global/utils/action-wrapper';
import { formatError, formatSuccess } from '@/features/global/utils/format-response';
import { acceptTermsSchema } from '@/features/legal/schemas/accept-terms.schema';
import { acceptTermsService } from '@/features/legal/services/accept-terms.service';
import { getLegalContentService } from '@/features/legal/services/get-legal-content.service';
import type { AcceptTermsInput } from '@/features/legal/types/legal-content.types';

export async function acceptTermsAction(input: AcceptTermsInput) {
    return actionWrapper(async () => {
        const { dbUser } = await requireAuth();

        // A user without a saved birth date must give one; with one saved, only the box is needed.
        const needsBirthDate = !dbUser.birthDate;
        const data = await acceptTermsSchema.validate(input, { abortEarly: true, stripUnknown: true });
        if (needsBirthDate && !data.birthDate) {
            return formatError('legal.acceptTerms.errors.invalidDate');
        }

        const legalContent = await getLegalContentService('TERMS');
        const currentVersion = legalContent?.version ?? 1;

        // Nothing about the birth date is saved when the schema rejected it (a minor never reaches here).
        await acceptTermsService(dbUser.id, currentVersion, needsBirthDate ? data.birthDate : undefined);

        return formatSuccess('Terms accepted', { version: currentVersion });
    });
}
