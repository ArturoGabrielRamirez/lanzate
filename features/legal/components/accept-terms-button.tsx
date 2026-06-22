'use client';

import { useRouter } from 'next/navigation';
import { useTransition } from 'react';
import { toast } from 'sonner';

import { Button } from '@/features/global/components/button/button';
import { acceptTermsAction } from '@/features/legal/actions/accept-terms.action';
import type { AcceptTermsButtonProps } from '@/features/legal/types/legal-content.types';

function AcceptTermsButton(_props: AcceptTermsButtonProps) {
    const router = useRouter();
    const [isPending, startTransition] = useTransition();

    function handleAccept() {
        startTransition(async () => {
            const result = await acceptTermsAction();
            if (result?.error) {
                toast.error('No se pudo guardar la aceptación. Intentá de nuevo.');
                return;
            }
            router.push('/dashboard');
            router.refresh();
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
