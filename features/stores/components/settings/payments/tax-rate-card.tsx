'use client';

import { Percent } from 'lucide-react';
import { useTranslations } from 'next-intl';
import { useState, useTransition } from 'react';
import { toast } from 'sonner';

import {
    BaseCard,
    BaseCardContent,
    BaseCardHeader,
} from '@/features/global/components/base-card';
import { Button } from '@/features/global/components/button/button';
import { NumberField } from '@/features/global/components/form/number-field';
import { Text } from '@/features/global/components/typography/text/text';
import { Switch } from '@/features/shadcn/components/ui/switch';
import { updateStoreTaxRateAction } from '@/features/stores/actions/update-store-tax-rate.action';
import type { TaxRateCardProps } from '@/features/stores/types/components';

export function TaxRateCard({ storeId, initialTaxRate }: TaxRateCardProps) {
    const t = useTranslations('store.settings.payments.taxRate');
    const [isPending, startTransition] = useTransition();
    const [enabled, setEnabled] = useState(initialTaxRate > 0);
    const [value, setValue] = useState<number | null>(initialTaxRate > 0 ? initialTaxRate : null);

    const effectiveValue = enabled ? (value ?? 0) : 0;
    const isDirty = effectiveValue !== initialTaxRate;

    function handleSave() {
        startTransition(async () => {
            const result = await updateStoreTaxRateAction(storeId, effectiveValue);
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
                description={t('description')}
                icon={
                    <span className="rounded-full p-1.5 md:p-2 block bg-primary/30">
                        <Percent className="size-4 md:size-5 text-primary" />
                    </span>
                }
            />
            <BaseCardContent className="pt-0 flex flex-col gap-1">
                <div className="flex items-center justify-between gap-4">
                    <div className="space-y-0.5">
                        <Text size="sm" className="font-medium">{t('field.label')}</Text>
                        <Text size="xs" className="text-muted-foreground">{t('field.description')}</Text>
                    </div>
                    <Switch
                        checked={enabled}
                        onCheckedChange={(v) => {
                            setEnabled(v);
                            if (v && value === null) setValue(0);
                        }}
                        disabled={isPending}
                    />
                </div>
                {enabled && (
                    <div className="border-t pt-3 mt-2">
                        <NumberField
                            label={t('field.label')}
                            hideLabel
                            value={value}
                            controlledOnChange={setValue}
                            suffix="%"
                            tooltip={t('field.description')}
                            min={0}
                            max={100}
                            step={0.01}
                            disabled={isPending}
                        />
                    </div>
                )}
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
