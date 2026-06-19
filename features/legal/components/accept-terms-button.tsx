'use client';

import { useTransition } from 'react';

import { Button } from '@/features/global/components/button/button';
import { acceptTermsAction } from '@/features/legal/actions/accept-terms.action';
import type { AcceptTermsButtonProps } from '@/features/legal/types/legal-content.types';

/**
 * AcceptTermsButton — client button that triggers the terms acceptance flow.
 *
 * Calls `acceptTermsAction` which records the user's acceptance of the current
 * published Terms & Conditions version and redirects to /dashboard on success.
 *
 * This is a Client Component because it uses `useTransition` for loading state.
 * Its parent page shell is a Server Component.
 */
function AcceptTermsButton(_props: AcceptTermsButtonProps) {
    const [isPending, startTransition] = useTransition();

    function handleAccept() {
        startTransition(async () => {
            await acceptTermsAction();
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
            {isPending ? 'Guardando aceptación...' : 'Acepto los términos y condiciones'}
        </Button>
    );
}

export { AcceptTermsButton };
