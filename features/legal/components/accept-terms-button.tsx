'use client';

import { yupResolver } from '@hookform/resolvers/yup';
import { useTranslations } from 'next-intl';
import { useTransition } from 'react';
import { FormProvider, useForm, useWatch } from 'react-hook-form';
import { toast } from 'sonner';

import { resolveAuthRedirect } from '@/features/auth/utils/resolve-auth-redirect';
import { Button } from '@/features/global/components/button/button';
import { CheckboxField } from '@/features/global/components/form/checkbox-field';
import { InputField } from '@/features/global/components/form/input-field';
import { acceptTermsAction } from '@/features/legal/actions/accept-terms.action';
import { acceptTermsSchema } from '@/features/legal/schemas/accept-terms.schema';
import type { AcceptTermsButtonProps, AcceptTermsInput } from '@/features/legal/types/legal-content.types';
import { useRouter } from '@/i18n/navigation';

function AcceptTermsButton({ redirectTo, hasBirthDate = false }: AcceptTermsButtonProps) {
    const t = useTranslations('legal.acceptTerms');
    const router = useRouter();
    const [isPending, startTransition] = useTransition();
    const today = new Date().toISOString().slice(0, 10);

    const form = useForm<AcceptTermsInput>({
        resolver: yupResolver(acceptTermsSchema) as never,
        // Validate as the user fills in, so the button only enables when everything is right
        mode: 'onChange',
        defaultValues: { birthDate: '', confirmed: false },
    });

    // With no birth date saved yet, the date is required: an empty one passes the schema but not the button
    const birthDate = useWatch({ control: form.control, name: 'birthDate' });
    const canSubmit = form.formState.isValid && (hasBirthDate || Boolean(birthDate));

    function handleAccept(values: AcceptTermsInput) {
        startTransition(async () => {
            const result = await acceptTermsAction(values);
            if (result?.hasError) {
                toast.error(t('saveError'));
                return;
            }
            // A full address (back to a store on its own subdomain) leaves this
            // host: the router can't, a full navigation can
            const target = resolveAuthRedirect(redirectTo);
            if (target?.kind === 'url') window.location.assign(target.value);
            else router.push(target?.value ?? '/dashboard');
        });
    }

    return (
        <FormProvider {...form}>
            <form onSubmit={form.handleSubmit(handleAccept)} className="flex flex-col gap-4">
                {!hasBirthDate && (
                    <InputField
                        name="birthDate"
                        type="date"
                        max={today}
                        label={t('birthDateLabel')}
                        placeholder={t('birthDateLabel')}
                        description={t('birthDateHint')}
                        isRequired
                    />
                )}
                <CheckboxField name="confirmed" label={hasBirthDate ? t('confirmLabelKnownAge') : t('confirmLabel')} />
                <Button
                    type="submit"
                    disabled={isPending || !canSubmit}
                    isLoading={isPending}
                    className="w-full md:w-auto"
                    size="lg"
                >
                    {isPending ? t('savingPending') : t('acceptButton')}
                </Button>
            </form>
        </FormProvider>
    );
}

export { AcceptTermsButton };
