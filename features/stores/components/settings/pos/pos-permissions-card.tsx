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
    });

    const isDirty = form.customerRequirement !== settings.customerRequirement;

    function set(key: keyof PosPermissionsFormState, value: string) {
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

                <div className="border-t my-3" />
                <div className="flex items-center justify-between gap-4 opacity-50">
                    <div className="space-y-0.5">
                        <Text size="sm" className="font-medium">{t('permissions.priceOverride.label')}</Text>
                        <Text size="xs" className="text-muted-foreground">{t('permissions.comingSoon')}</Text>
                    </div>
                    <Switch disabled />
                </div>

                <div className="border-t my-3" />
                <div className="flex items-center justify-between gap-4 opacity-50">
                    <div className="space-y-0.5">
                        <Text size="sm" className="font-medium">{t('permissions.customProducts.label')}</Text>
                        <Text size="xs" className="text-muted-foreground">{t('permissions.comingSoon')}</Text>
                    </div>
                    <Switch disabled />
                </div>

                <div className="border-t my-3" />
                <div className="flex items-center justify-between gap-4 opacity-50">
                    <div className="space-y-0.5">
                        <Text size="sm" className="font-medium">{t('permissions.cashierDiscounts.label')}</Text>
                        <Text size="xs" className="text-muted-foreground">{t('permissions.comingSoon')}</Text>
                    </div>
                    <Switch disabled />
                </div>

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