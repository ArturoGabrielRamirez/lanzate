'use client';

import { useEffect, useState, useTransition } from 'react';
import { toast } from 'sonner';
import { useTranslations } from 'next-intl';

import { handleResendSignupConfirmationAction } from '@/features/auth/actions/handle-resend-signup-confirmation.action';
import { AUTH_ERROR_MESSAGES } from '@/features/auth/constants';
import { Button } from '@/features/global/components/button/button';

function ResendConfirmationForm() {
    const t = useTranslations();
    const [email, setEmail] = useState('');
    const [isPending, startTransition] = useTransition();
    const [cooldown, setCooldown] = useState(0);

    useEffect(() => {
        if (cooldown <= 0) return;
        const timer = setTimeout(() => setCooldown((s) => s - 1), 1000);
        return () => clearTimeout(timer);
    }, [cooldown]);

    function handleResend() {
        if (!email.trim() || cooldown > 0) return;
        startTransition(async () => {
            const result = await handleResendSignupConfirmationAction({ email: email.trim() });
            if (result.hasError) {
                if (result.message === AUTH_ERROR_MESSAGES.RATE_LIMIT_EXCEEDED) {
                    setCooldown((result.messageValues?.seconds as number) ?? 60);
                } else {
                    toast.error(t(result.message as Parameters<typeof t>[0]));
                }
            } else {
                toast.success(t(result.message as Parameters<typeof t>[0]));
            }
        });
    }

    const isCooling = cooldown > 0;
    const isDisabled = isPending || !email.trim() || isCooling;

    return (
        <div className="flex flex-col gap-3 w-full">
            <input
                type="email"
                value={email}
                onChange={(e) => setEmail(e.target.value)}
                placeholder={t('auth.signup.confirmation.resend.emailPlaceholder')}
                disabled={isPending}
                className="flex h-10 w-full rounded-md border border-input bg-input px-3 py-2 text-sm ring-offset-background placeholder:text-muted-foreground focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring focus-visible:ring-offset-2 disabled:opacity-50"
            />
            <Button
                onClick={handleResend}
                disabled={isDisabled}
                isLoading={isPending}
                variant="outline"
                className={`w-full transition-colors ${isCooling ? 'text-muted-foreground cursor-not-allowed' : ''}`}
            >
                {isPending
                    ? t('auth.login.resendConfirmation.sending')
                    : isCooling
                    ? t('auth.signup.confirmation.resend.cooldown', { seconds: cooldown })
                    : t('auth.signup.confirmation.resend.button')}
            </Button>
        </div>
    );
}

export { ResendConfirmationForm };
