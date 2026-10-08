'use client';

import { HandCoins } from 'lucide-react';
import { useTranslations } from 'next-intl';
import { useState, useTransition } from 'react';
import { toast } from 'sonner';

import {
    BaseCard,
    BaseCardContent,
    BaseCardHeader,
} from '@/features/global/components/base-card';
import { Button } from '@/features/global/components/button/button';
import { updateStoreMinimumOrderCheckoutSettingsAction } from '@/features/stores/actions/update-store-minimum-order-checkout-settings.action';
import { LimitToggleRow } from '@/features/stores/components/settings/payments/limit-toggle-row';
import type { MinimumOrderCardProps } from '@/features/stores/types/components';

export function MinimumOrderCard({ storeId, checkoutSettings }: MinimumOrderCardProps) {
    const t = useTranslations('store.settings.payments.globalSettings');
    const [isPending, startTransition] = useTransition();

    const [enabled, setEnabled] = useState(checkoutSettings.minimumOrderAmount !== null);
    const [value, setValue] = useState<number | null>(checkoutSettings.minimumOrderAmount);

    const effectiveValue = enabled ? value : null;
    const isDirty = effectiveValue !== checkoutSettings.minimumOrderAmount;

    function handleSave() {
        startTransition(async () => {
            const result = await updateStoreMinimumOrderCheckoutSettingsAction({
                storeId,
                minimumOrderAmount: effectiveValue,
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
                title={t('minimumOrder.title')}
                icon={
                    <span className="rounded-full p-1.5 md:p-2 block bg-primary/30">
                        <HandCoins className="size-4 md:size-5 text-primary" />
                    </span>
                }
            />
            <BaseCardContent className="pt-0 flex flex-col gap-1">
                <LimitToggleRow
                    label={t('minimumOrder.label')}
                    description={t('minimumOrder.description')}
                    enabled={enabled}
                    value={value}
                    onEnabledChange={(v) => {
                        setEnabled(v);
                        if (!v) setValue(null);
                        else if (value === null) setValue(0);
                    }}
                    onValueChange={setValue}
                    isPending={isPending}
                    tooltip={t('minimumOrder.description')}
                    min={0}
                    step={0.01}
                />

                {isDirty && (
                    <div className="flex justify-end pt-4 border-t mt-3">
                        <Button size="sm" onClick={handleSave} isLoading={isPending} data-settings-save>
                            {t('save')}
                        </Button>
                    </div>
                )}
            </BaseCardContent>
        </BaseCard>
    );
}
