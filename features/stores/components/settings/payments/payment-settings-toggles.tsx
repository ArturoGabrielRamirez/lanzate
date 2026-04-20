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
import { updateStoreCheckoutSettingsAction } from '@/features/stores/actions/update-store-checkout-settings.action';
import { LimitToggleRow } from '@/features/stores/components/settings/payments/limit-toggle-row';
import type { PaymentSettingsTogglesProps } from '@/features/stores/types/components';

export function PaymentSettingsToggles({ storeId, checkoutSettings }: PaymentSettingsTogglesProps) {
    const t = useTranslations('store.settings.payments.globalSettings');
    const [isPending, startTransition] = useTransition();

    const [multiplePayments, setMultiplePayments] = useState(checkoutSettings.multiplePaymentsEnabled);
    const [perBranchMethods, setPerBranchMethods] = useState(checkoutSettings.perBranchPaymentMethods);
    const [payLater, setPayLater] = useState(checkoutSettings.payLaterEnabled);
    const [fiado, setFiado] = useState(checkoutSettings.fiadoEnabled);

    const [minimumOrderEnabled, setMinimumOrderEnabled] = useState(checkoutSettings.minimumOrderAmount !== null);
    const [minimumOrderValue, setMinimumOrderValue] = useState<number | null>(checkoutSettings.minimumOrderAmount);

    const [shippingFlatEnabled, setShippingFlatEnabled] = useState(checkoutSettings.shippingFlatRate !== null);
    const [shippingFlatValue, setShippingFlatValue] = useState<number | null>(checkoutSettings.shippingFlatRate);

    const [shippingFreeAboveEnabled, setShippingFreeAboveEnabled] = useState(checkoutSettings.shippingFreeAbove !== null);
    const [shippingFreeAboveValue, setShippingFreeAboveValue] = useState<number | null>(checkoutSettings.shippingFreeAbove);

    const effectiveMinimumOrder = minimumOrderEnabled ? minimumOrderValue : null;
    const effectiveShippingFlat = shippingFlatEnabled ? shippingFlatValue : null;
    const effectiveShippingFreeAbove = shippingFreeAboveEnabled ? shippingFreeAboveValue : null;

    const isDirty =
        multiplePayments !== checkoutSettings.multiplePaymentsEnabled ||
        perBranchMethods !== checkoutSettings.perBranchPaymentMethods ||
        payLater !== checkoutSettings.payLaterEnabled ||
        fiado !== checkoutSettings.fiadoEnabled ||
        effectiveMinimumOrder !== checkoutSettings.minimumOrderAmount ||
        effectiveShippingFlat !== checkoutSettings.shippingFlatRate ||
        effectiveShippingFreeAbove !== checkoutSettings.shippingFreeAbove;

    const toggles = [
        {
            key: 'multiplePayments',
            label: t('multiplePayments.label'),
            description: t('multiplePayments.description'),
            checked: multiplePayments,
            onChange: setMultiplePayments,
        },
        {
            key: 'perBranchMethods',
            label: t('perBranchMethods.label'),
            description: t('perBranchMethods.description'),
            checked: perBranchMethods,
            onChange: setPerBranchMethods,
        },
        {
            key: 'payLater',
            label: t('payLater.label'),
            description: t('payLater.description'),
            checked: payLater,
            onChange: setPayLater,
        },
        {
            key: 'fiado',
            label: t('fiado.label'),
            description: t('fiado.description'),
            checked: fiado,
            onChange: setFiado,
        },
    ];

    function handleSave() {
        startTransition(async () => {
            const result = await updateStoreCheckoutSettingsAction({
                storeId,
                multiplePaymentsEnabled: multiplePayments,
                perBranchPaymentMethods: perBranchMethods,
                payLaterEnabled: payLater,
                fiadoEnabled: fiado,
                minimumOrderAmount: effectiveMinimumOrder,
                shippingFlatRate: effectiveShippingFlat,
                shippingFreeAbove: effectiveShippingFreeAbove,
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
                {toggles.map((toggle, i) => (
                    <div key={toggle.key}>
                        {i > 0 && <div className="border-t my-3" />}
                        <div className="flex items-center justify-between gap-4">
                            <div className="space-y-0.5">
                                <Text size="sm" className="font-medium">{toggle.label}</Text>
                                <Text size="xs" className="text-muted-foreground">{toggle.description}</Text>
                            </div>
                            <Switch
                                checked={toggle.checked}
                                onCheckedChange={toggle.onChange}
                                disabled={isPending}
                            />
                        </div>
                    </div>
                ))}

                <div className="border-t my-3" />

                <LimitToggleRow
                    label={t('minimumOrder.label')}
                    description={t('minimumOrder.description')}
                    enabled={minimumOrderEnabled}
                    value={minimumOrderValue}
                    onEnabledChange={(v) => {
                        setMinimumOrderEnabled(v);
                        if (!v) setMinimumOrderValue(null);
                        else if (minimumOrderValue === null) setMinimumOrderValue(0);
                    }}
                    onValueChange={setMinimumOrderValue}
                    isPending={isPending}
                    tooltip={t('minimumOrder.description')}
                    min={0}
                    step={0.01}
                />

                <div className="border-t my-3" />

                <LimitToggleRow
                    label={t('shippingFlat.label')}
                    description={t('shippingFlat.description')}
                    enabled={shippingFlatEnabled}
                    value={shippingFlatValue}
                    onEnabledChange={(v) => {
                        setShippingFlatEnabled(v);
                        if (!v) setShippingFlatValue(null);
                        else if (shippingFlatValue === null) setShippingFlatValue(0);
                    }}
                    onValueChange={setShippingFlatValue}
                    isPending={isPending}
                    tooltip={t('shippingFlat.description')}
                    min={0}
                    step={0.01}
                />

                <div className="border-t my-3" />

                <LimitToggleRow
                    label={t('shippingFreeAbove.label')}
                    description={t('shippingFreeAbove.description')}
                    enabled={shippingFreeAboveEnabled}
                    value={shippingFreeAboveValue}
                    onEnabledChange={(v) => {
                        setShippingFreeAboveEnabled(v);
                        if (!v) setShippingFreeAboveValue(null);
                        else if (shippingFreeAboveValue === null) setShippingFreeAboveValue(0);
                    }}
                    onValueChange={setShippingFreeAboveValue}
                    isPending={isPending}
                    tooltip={t('shippingFreeAbove.description')}
                    min={0}
                    step={0.01}
                />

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
