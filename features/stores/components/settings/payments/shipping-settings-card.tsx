'use client';

import { Truck } from 'lucide-react';
import { useTranslations } from 'next-intl';
import { useState, useTransition } from 'react';
import { toast } from 'sonner';

import {
    BaseCard,
    BaseCardContent,
    BaseCardHeader,
} from '@/features/global/components/base-card';
import { Button } from '@/features/global/components/button/button';
import { updateStoreShippingCheckoutSettingsAction } from '@/features/stores/actions/update-store-shipping-checkout-settings.action';
import { LimitToggleRow } from '@/features/stores/components/settings/payments/limit-toggle-row';
import type { ShippingSettingsCardProps } from '@/features/stores/types/components';

export function ShippingSettingsCard({ storeId, checkoutSettings }: ShippingSettingsCardProps) {
    const t = useTranslations('store.settings.payments.globalSettings');
    const [isPending, startTransition] = useTransition();

    const [shippingFlatEnabled, setShippingFlatEnabled] = useState(checkoutSettings.shippingFlatRate !== null);
    const [shippingFlatValue, setShippingFlatValue] = useState<number | null>(checkoutSettings.shippingFlatRate);
    const [shippingFreeAboveEnabled, setShippingFreeAboveEnabled] = useState(checkoutSettings.shippingFreeAbove !== null);
    const [shippingFreeAboveValue, setShippingFreeAboveValue] = useState<number | null>(checkoutSettings.shippingFreeAbove);

    const effectiveShippingFlat = shippingFlatEnabled ? shippingFlatValue : null;
    const effectiveShippingFreeAbove = shippingFreeAboveEnabled ? shippingFreeAboveValue : null;

    const isDirty =
        effectiveShippingFlat !== checkoutSettings.shippingFlatRate ||
        effectiveShippingFreeAbove !== checkoutSettings.shippingFreeAbove;

    function handleSave() {
        startTransition(async () => {
            const result = await updateStoreShippingCheckoutSettingsAction({
                storeId,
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
                title={t('shipping.title')}
                icon={
                    <span className="rounded-full p-1.5 md:p-2 block bg-primary/30">
                        <Truck className="size-4 md:size-5 text-primary" />
                    </span>
                }
            />
            <BaseCardContent className="pt-0 flex flex-col gap-1">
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
