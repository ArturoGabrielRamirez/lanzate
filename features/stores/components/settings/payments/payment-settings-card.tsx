'use client';

import { Settings2 } from 'lucide-react';
import { useTranslations } from 'next-intl';
import { useState, useTransition } from 'react';
import { toast } from 'sonner';

import {
    BaseCard,
    BaseCardContent,
    BaseCardHeader,
} from '@/features/global/components/base-card';
import { Button } from '@/features/global/components/button/button';
import { Text } from '@/features/global/components/typography/text/text';
import { Switch } from '@/features/shadcn/components/ui/switch';
import { updateStorePaymentCheckoutSettingsAction } from '@/features/stores/actions/update-store-payment-checkout-settings.action';
import type { PaymentSettingsCardProps } from '@/features/stores/types/components';

export function PaymentSettingsCard({ storeId, checkoutSettings }: PaymentSettingsCardProps) {
    const t = useTranslations('store.settings.payments.globalSettings');
    const [isPending, startTransition] = useTransition();

    const [multiplePayments, setMultiplePayments] = useState(checkoutSettings.multiplePaymentsEnabled);
    const [perBranchMethods, setPerBranchMethods] = useState(checkoutSettings.perBranchPaymentMethods);
    const [payLater, setPayLater] = useState(checkoutSettings.payLaterEnabled);
    const [fiado, setFiado] = useState(checkoutSettings.fiadoEnabled);

    const isDirty =
        multiplePayments !== checkoutSettings.multiplePaymentsEnabled ||
        perBranchMethods !== checkoutSettings.perBranchPaymentMethods ||
        payLater !== checkoutSettings.payLaterEnabled ||
        fiado !== checkoutSettings.fiadoEnabled;

    function handleSave() {
        startTransition(async () => {
            const result = await updateStorePaymentCheckoutSettingsAction({
                storeId,
                multiplePaymentsEnabled: multiplePayments,
                perBranchPaymentMethods: perBranchMethods,
                payLaterEnabled: payLater,
                fiadoEnabled: fiado,
            });

            if (result.hasError) {
                toast.error(t('saveError'));
            } else {
                toast.success(t('saveSuccess'));
            }
        });
    }

    return (
        <BaseCard variant="default" rounded="md" grainy>
            <BaseCardHeader
                title={t('title')}
                icon={
                    <span className="rounded-full p-1.5 md:p-2 block bg-primary/30">
                        <Settings2 className="size-4 md:size-5 text-primary" />
                    </span>
                }
            />
            <BaseCardContent className="pt-0 flex flex-col gap-1">
                <div className="flex items-center justify-between gap-4">
                    <div className="space-y-0.5">
                        <Text size="sm" className="font-medium">{t('multiplePayments.label')}</Text>
                        <Text size="xs" className="text-muted-foreground">{t('multiplePayments.description')}</Text>
                    </div>
                    <Switch
                        checked={multiplePayments}
                        onCheckedChange={setMultiplePayments}
                        disabled={isPending}
                    />
                </div>

                <div className="border-t my-3" />

                <div className="flex items-center justify-between gap-4">
                    <div className="space-y-0.5">
                        <Text size="sm" className="font-medium">{t('perBranchMethods.label')}</Text>
                        <Text size="xs" className="text-muted-foreground">{t('perBranchMethods.description')}</Text>
                    </div>
                    <Switch
                        checked={perBranchMethods}
                        onCheckedChange={setPerBranchMethods}
                        disabled={isPending}
                    />
                </div>

                <div className="border-t my-3" />

                <div className="flex items-center justify-between gap-4">
                    <div className="space-y-0.5">
                        <Text size="sm" className="font-medium">{t('payLater.label')}</Text>
                        <Text size="xs" className="text-muted-foreground">{t('payLater.description')}</Text>
                    </div>
                    <Switch
                        checked={payLater}
                        onCheckedChange={setPayLater}
                        disabled={isPending}
                    />
                </div>

                <div className="border-t my-3" />

                <div className="flex items-center justify-between gap-4">
                    <div className="space-y-0.5">
                        <Text size="sm" className="font-medium">{t('fiado.label')}</Text>
                        <Text size="xs" className="text-muted-foreground">{t('fiado.description')}</Text>
                    </div>
                    <Switch
                        checked={fiado}
                        onCheckedChange={setFiado}
                        disabled={isPending}
                    />
                </div>

                {isDirty && (
                    <div className="flex justify-end pt-4 border-t mt-3">
                        <Button size="sm" onClick={handleSave} isLoading={isPending}>
                            {t('save')}
                        </Button>
                    </div>
                )}
            </BaseCardContent>
        </BaseCard>
    );
}
