'use client';

import { ShoppingCart } from 'lucide-react';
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
import { Input } from '@/features/shadcn/components/ui/input';
import {
    Select,
    SelectContent,
    SelectItem,
    SelectTrigger,
    SelectValue,
} from '@/features/shadcn/components/ui/select';
import { updateStorePosCheckoutSettingsAction } from '@/features/stores/actions/update-store-pos-checkout-settings.action';
import { POS_CHECKOUT_MODES, POS_FULFILLMENT_TYPES } from '@/features/stores/constants/pos-settings.constants';
import type { PosCheckoutCardProps, } from '@/features/stores/types/components';
import type { PosCheckoutFormState } from '@/features/stores/types/pos-settings.types';

export function PosCheckoutCard({ storeId, settings }: PosCheckoutCardProps) {
    const t = useTranslations('store.settings.pos');
    const [isPending, startTransition] = useTransition();
    const [form, setForm] = useState<PosCheckoutFormState>({
        defaultCheckoutMode: settings.defaultCheckoutMode,
        depositDefaultPercent: settings.depositDefaultPercent,
        quoteDefaultExpirationDays: settings.quoteDefaultExpirationDays,
        defaultFulfillmentType: settings.defaultFulfillmentType,
    });

    const isDirty =
        form.defaultCheckoutMode !== settings.defaultCheckoutMode ||
        form.depositDefaultPercent !== settings.depositDefaultPercent ||
        form.quoteDefaultExpirationDays !== settings.quoteDefaultExpirationDays ||
        form.defaultFulfillmentType !== settings.defaultFulfillmentType;

    function set<K extends keyof PosCheckoutFormState>(key: K, value: PosCheckoutFormState[K]) {
        setForm((prev) => ({ ...prev, [key]: value }));
    }

    function handleSave() {
        startTransition(async () => {
            const result = await updateStorePosCheckoutSettingsAction({ storeId, ...form });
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
                title={t('checkout.title')}
                icon={
                    <span className="rounded-full p-1.5 md:p-2 block bg-primary/30">
                        <ShoppingCart className="size-4 md:size-5 text-primary" />
                    </span>
                }
            />
            <BaseCardContent className="pt-0 flex flex-col gap-4">
                <div className="flex items-center justify-between gap-4">
                    <div className="space-y-0.5">
                        <Text size="sm" className="font-medium">{t('checkout.defaultMode.label')}</Text>
                        <Text size="xs" className="text-muted-foreground">{t('checkout.defaultMode.description')}</Text>
                    </div>
                    <Select
                        value={form.defaultCheckoutMode}
                        onValueChange={(v) => set('defaultCheckoutMode', v)}
                        disabled={isPending}
                    >
                        <SelectTrigger className="w-36">
                            <SelectValue />
                        </SelectTrigger>
                        <SelectContent>
                            {POS_CHECKOUT_MODES.map((mode) => (
                                <SelectItem key={mode} value={mode}>
                                    {t(`checkout.modes.${mode}`)}
                                </SelectItem>
                            ))}
                        </SelectContent>
                    </Select>
                </div>

                <div className="border-t pt-3 flex items-center justify-between gap-4">
                    <div className="space-y-0.5">
                        <Text size="sm" className="font-medium">{t('checkout.defaultFulfillment.label')}</Text>
                        <Text size="xs" className="text-muted-foreground">{t('checkout.defaultFulfillment.description')}</Text>
                    </div>
                    <Select
                        value={form.defaultFulfillmentType}
                        onValueChange={(v) => set('defaultFulfillmentType', v)}
                        disabled={isPending}
                    >
                        <SelectTrigger className="w-36">
                            <SelectValue />
                        </SelectTrigger>
                        <SelectContent>
                            {POS_FULFILLMENT_TYPES.map((type) => (
                                <SelectItem key={type} value={type}>
                                    {t(`checkout.fulfillmentTypes.${type}`)}
                                </SelectItem>
                            ))}
                        </SelectContent>
                    </Select>
                </div>

                <div className="border-t pt-3 flex items-center justify-between gap-4">
                    <div className="space-y-0.5">
                        <Text size="sm" className="font-medium">{t('checkout.depositPercent.label')}</Text>
                        <Text size="xs" className="text-muted-foreground">{t('checkout.depositPercent.description')}</Text>
                    </div>
                    <div className="relative">
                        <Input
                            type="number"
                            min={0}
                            max={100}
                            step={1}
                            className="w-24 text-right pr-7"
                            value={form.depositDefaultPercent}
                            onChange={(e) => set('depositDefaultPercent', parseFloat(e.target.value) || 0)}
                            disabled={isPending}
                        />
                        <span className="absolute right-2.5 top-1/2 -translate-y-1/2 text-muted-foreground text-sm pointer-events-none">%</span>
                    </div>
                </div>

                <div className="border-t pt-3 flex items-center justify-between gap-4">
                    <div className="space-y-0.5">
                        <Text size="sm" className="font-medium">{t('checkout.quoteExpiration.label')}</Text>
                        <Text size="xs" className="text-muted-foreground">{t('checkout.quoteExpiration.description')}</Text>
                    </div>
                    <div className="flex items-center gap-1.5">
                        <Input
                            type="number"
                            min={1}
                            step={1}
                            className="w-20 text-right"
                            value={form.quoteDefaultExpirationDays}
                            onChange={(e) => set('quoteDefaultExpirationDays', parseInt(e.target.value) || 7)}
                            disabled={isPending}
                        />
                        <Text size="xs" className="text-muted-foreground whitespace-nowrap">{t('checkout.quoteExpiration.unit')}</Text>
                    </div>
                </div>

                {isDirty && (
                    <div className="flex justify-end pt-2 border-t mt-0">
                        <Button size="sm" onClick={handleSave} isLoading={isPending}>
                            {t('save')}
                        </Button>
                    </div>
                )}
            </BaseCardContent>
        </BaseCard>
    );
}
