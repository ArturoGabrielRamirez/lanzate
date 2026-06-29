'use client';

import { useEffect, useState, useTransition } from 'react';
import { useTranslations } from 'next-intl';

import { handleResendSignupConfirmationAction } from '@/features/auth/actions/handle-resend-signup-confirmation.action';
import { AUTH_ERROR_MESSAGES } from '@/features/auth/constants';
import { Button } from '@/features/global/components/button/button';

type SendStatus = 'idle' | 'sent' | 'rate-limited';

const SENT_COOLDOWN_S = 60;

function ResendConfirmationForm() {
    const t = useTranslations();
    const [email, setEmail] = useState('');
    const [isPending, startTransition] = useTransition();
    const [cooldown, setCooldown] = useState(0);
    const [status, setStatus] = useState<SendStatus>('idle');

    useEffect(() => {
        if (cooldown <= 0) {
            if (status !== 'idle') setStatus('idle');
            return;
        }
        const timer = setTimeout(() => setCooldown((s) => s - 1), 1000);
        return () => clearTimeout(timer);
    }, [cooldown, status]);

    function handleResend() {
        if (!email.trim() || cooldown > 0) return;
        startTransition(async () => {
            const result = await handleResendSignupConfirmationAction({ email: email.trim() });
            if (result.hasError) {
                if (result.message === AUTH_ERROR_MESSAGES.RATE_LIMIT_EXCEEDED) {
                    setStatus('rate-limited');
                    setCooldown((result.messageValues?.seconds as number) ?? SENT_COOLDOWN_S);
                }
                // other errors: do nothing special, action wrapper handles generic toast
            } else {
                setStatus('sent');
                setCooldown(SENT_COOLDOWN_S);
            }
        });
    }

    const isCooling = cooldown > 0;

    return (
        <div className="flex flex-col gap-2 w-full">
            <input
                type="email"
                value={email}
                onChange={(e) => setEmail(e.target.value)}
                placeholder={t('auth.signup.confirmation.resend.emailPlaceholder')}
                disabled={isPending || isCooling}
                className="flex h-10 w-full rounded-md border border-input bg-input px-3 py-2 text-sm ring-offset-background placeholder:text-muted-foreground focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring focus-visible:ring-offset-2 disabled:opacity-50"
            />
            <Button
                onClick={handleResend}
                disabled={isPending || !email.trim() || isCooling}
                isLoading={isPending}
                variant="outline"
                className={`w-full transition-colors ${isCooling ? 'text-muted-foreground cursor-not-allowed' : ''}`}
            >
                {isPending
                    ? t('auth.login.resendConfirmation.sending')
                    : isCooling
                    ? t('auth.signup.confirmation.resend.canResendIn', { seconds: cooldown })
                    : t('auth.signup.confirmation.resend.button')}
            </Button>

            {status !== 'idle' && (
                <p className="text-xs text-muted-foreground text-center leading-relaxed">
                    {status === 'sent'
                        ? t('auth.signup.confirmation.resend.sent')
                        : t('auth.signup.confirmation.resend.rateLimited')}
                </p>
            )}
        </div>
    );
}

export { ResendConfirmationForm };
