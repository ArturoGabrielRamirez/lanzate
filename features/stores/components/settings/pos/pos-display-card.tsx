'use client';

import { MonitorSmartphone } from 'lucide-react';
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
import { updateStorePosDisplaySettingsAction } from '@/features/stores/actions/update-store-pos-display-settings.action';
import { POS_DISPLAY_ITEMS, POS_NOTES_REQUIREMENTS } from '@/features/stores/constants/pos-settings.constants';
import type { PosDisplayCardProps } from '@/features/stores/types/components';
import type { PosDisplayFormState } from '@/features/stores/types/pos-settings.types';

export function PosDisplayCard({ storeId, settings }: PosDisplayCardProps) {
    const t = useTranslations('store.settings.pos');
    const [isPending, startTransition] = useTransition();
    const [form, setForm] = useState<PosDisplayFormState>({
        showProductCost: settings.showProductCost,
        roundTotals: settings.roundTotals,
        notesRequirement: settings.notesRequirement,
    });

    const isDirty =
        form.showProductCost !== settings.showProductCost ||
        form.roundTotals !== settings.roundTotals ||
        form.notesRequirement !== settings.notesRequirement;

    function set<K extends keyof PosDisplayFormState>(key: K, value: PosDisplayFormState[K]) {
        setForm((prev) => ({ ...prev, [key]: value }));
    }

    function handleSave() {
        startTransition(async () => {
            const result = await updateStorePosDisplaySettingsAction({ storeId, ...form });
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
                title={t('display.title')}
                icon={
                    <span className="rounded-full p-1.5 md:p-2 block bg-primary/30">
                        <MonitorSmartphone className="size-4 md:size-5 text-primary" />
                    </span>
                }
            />
            <BaseCardContent className="pt-0 flex flex-col gap-1">
                {POS_DISPLAY_ITEMS.map((item, i) => (
                    <div key={item.key}>
                        {i > 0 && <div className="border-t my-3" />}
                        <div className="flex items-center justify-between gap-4">
                            <div className="space-y-0.5">
                                <Text size="sm" className="font-medium">{t(`${item.tKey}.label`)}</Text>
                                <Text size="xs" className="text-muted-foreground">{t(`${item.tKey}.description`)}</Text>
                            </div>
                            <Switch
                                checked={form[item.key]}
                                onCheckedChange={(v) => set(item.key, v)}
                                disabled={isPending}
                            />
                        </div>
                    </div>
                ))}

                <div className="border-t my-3" />
                <div className="flex items-center justify-between gap-4">
                    <div className="space-y-0.5">
                        <Text size="sm" className="font-medium">{t('display.orderNotes.label')}</Text>
                        <Text size="xs" className="text-muted-foreground">{t('display.orderNotes.description')}</Text>
                    </div>
                    <Select
                        value={form.notesRequirement}
                        onValueChange={(v) => set('notesRequirement', v)}
                        disabled={isPending}
                    >
                        <SelectTrigger className="w-36">
                            <SelectValue />
                        </SelectTrigger>
                        <SelectContent>
                            {POS_NOTES_REQUIREMENTS.map((req) => (
                                <SelectItem key={req} value={req}>
                                    {t(`display.orderNotesRequirements.${req}`)}
                                </SelectItem>
                            ))}
                        </SelectContent>
                    </Select>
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