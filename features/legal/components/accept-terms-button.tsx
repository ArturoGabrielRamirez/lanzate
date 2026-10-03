'use client';

import { useTranslations } from 'next-intl';
import { useTransition } from 'react';
import { toast } from 'sonner';

import { Button } from '@/features/global/components/button/button';
import { acceptTermsAction } from '@/features/legal/actions/accept-terms.action';
import type { AcceptTermsButtonProps } from '@/features/legal/types/legal-content.types';
import { useRouter } from '@/i18n/navigation';

function AcceptTermsButton({ redirectTo }: AcceptTermsButtonProps) {
    const t = useTranslations('legal.acceptTerms');
    const router = useRouter();
    const [isPending, startTransition] = useTransition();

    function handleAccept() {
        startTransition(async () => {
            const result = await acceptTermsAction();
            if (result?.hasError) {
                toast.error(t('saveError'));
                return;
            }
            router.push(redirectTo ?? '/dashboard');
        });
    }

    return (
        <Button
            onClick={handleAccept}
            disabled={isPending}
            isLoading={isPending}
            className="w-full md:w-auto"
            size="lg"
        >
            {isPending ? t('savingPending') : t('acceptButton')}
        </Button>
    );
}

export { AcceptTermsButton };
