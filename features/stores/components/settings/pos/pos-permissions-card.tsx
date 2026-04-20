'use client';

import { User } from 'lucide-react';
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
import { Switch } from '@/features/shadcn/components/ui/switch';
import { updateStorePosPermissionsSettingsAction } from '@/features/stores/actions/update-store-pos-permissions-settings.action';
import { POS_CUSTOMER_REQUIREMENTS } from '@/features/stores/constants/pos-settings.constants';
import type { PosPermissionsCardProps } from '@/features/stores/types/components';
import type { PosPermissionsFormState } from '@/features/stores/types/pos-settings.types';

export function PosPermissionsCard({ storeId, settings }: PosPermissionsCardProps) {
    const t = useTranslations('store.settings.pos');
    const [isPending, startTransition] = useTransition();
    const [form, setForm] = useState<PosPermissionsFormState>({
        customerRequirement: settings.customerRequirement,
        allowPriceOverride: settings.allowPriceOverride,
        allowCustomProducts: settings.allowCustomProducts,
        allowCashierDiscounts: settings.allowCashierDiscounts,
        maxDiscountPercent: settings.maxDiscountPercent,
    });

    const isDirty =
        form.customerRequirement !== settings.customerRequirement ||
        form.allowPriceOverride !== settings.allowPriceOverride ||
        form.allowCustomProducts !== settings.allowCustomProducts ||
        form.allowCashierDiscounts !== settings.allowCashierDiscounts ||
        form.maxDiscountPercent !== settings.maxDiscountPercent;

    function set<K extends keyof PosPermissionsFormState>(key: K, value: PosPermissionsFormState[K]) {
        setForm((prev) => ({ ...prev, [key]: value }));
    }

    function handleSave() {
        startTransition(async () => {
            const result = await updateStorePosPermissionsSettingsAction({ storeId, ...form });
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
                title={t('permissions.title')}
                icon={
                    <span className="rounded-full p-1.5 md:p-2 block bg-primary/30">
                        <User className="size-4 md:size-5 text-primary" />
                    </span>
                }
            />
            <BaseCardContent className="pt-0 flex flex-col gap-1">
                <div className="flex items-center justify-between gap-4">
                    <div className="space-y-0.5">
                        <Text size="sm" className="font-medium">{t('permissions.customerRequirement.label')}</Text>
                        <Text size="xs" className="text-muted-foreground">{t('permissions.customerRequirement.description')}</Text>
                    </div>
                    <Select
                        value={form.customerRequirement}
                        onValueChange={(v) => set('customerRequirement', v)}
                        disabled={isPending}
                    >
                        <SelectTrigger className="w-36">
                            <SelectValue />
                        </SelectTrigger>
                        <SelectContent>
                            {POS_CUSTOMER_REQUIREMENTS.map((req) => (
                                <SelectItem key={req} value={req}>
                                    {t(`permissions.customerRequirements.${req}`)}
                                </SelectItem>
                            ))}
                        </SelectContent>
                    </Select>
                </div>

                {([
                    { key: 'allowPriceOverride', label: t('permissions.priceOverride.label'), desc: t('permissions.priceOverride.description') },
                    { key: 'allowCustomProducts', label: t('permissions.customProducts.label'), desc: t('permissions.customProducts.description') },
                    { key: 'allowCashierDiscounts', label: t('permissions.cashierDiscounts.label'), desc: t('permissions.cashierDiscounts.description') },
                ] as const).map((item) => (
                    <div key={item.key}>
                        <div className="border-t my-3" />
                        <div className="flex items-center justify-between gap-4">
                            <div className="space-y-0.5">
                                <Text size="sm" className="font-medium">{item.label}</Text>
                                <Text size="xs" className="text-muted-foreground">{item.desc}</Text>
                            </div>
                            <Switch
                                checked={form[item.key]}
                                onCheckedChange={(v) => set(item.key, v)}
                                disabled={isPending}
                            />
                        </div>
                    </div>
                ))}

                {form.allowCashierDiscounts && (
                    <div className="border-t pt-3 flex items-center justify-between gap-4">
                        <div className="space-y-0.5">
                            <Text size="sm" className="font-medium">{t('permissions.maxDiscount.label')}</Text>
                            <Text size="xs" className="text-muted-foreground">{t('permissions.maxDiscount.description')}</Text>
                        </div>
                        <div className="relative">
                            <Input
                                type="number"
                                min={0}
                                max={100}
                                step={1}
                                className="w-24 text-right pr-7"
                                value={form.maxDiscountPercent}
                                onChange={(e) => set('maxDiscountPercent', parseFloat(e.target.value) || 0)}
                                disabled={isPending}
                            />
                            <span className="absolute right-2.5 top-1/2 -translate-y-1/2 text-muted-foreground text-sm pointer-events-none">%</span>
                        </div>
                    </div>
                )}

                {isDirty && (
                    <div className="flex justify-end pt-2 border-t mt-3">
                        <Button size="sm" onClick={handleSave} isLoading={isPending}>
                            {t('save')}
                        </Button>
                    </div>
                )}
            </BaseCardContent>
        </BaseCard>
    );
}
