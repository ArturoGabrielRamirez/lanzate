'use client';

import { Settings2 } from 'lucide-react';
import { useTranslations } from 'next-intl';
import { useState } from 'react';

import {
    BaseCard,
    BaseCardContent,
    BaseCardHeader,
} from '@/features/global/components/base-card';
import { Button } from '@/features/global/components/button/button';
import { Text } from '@/features/global/components/typography/text/text';
import { Switch } from '@/features/shadcn/components/ui/switch';

export function PaymentSettingsToggles() {
    const t = useTranslations('store.settings.payments.globalSettings');

    const [multiplePayments, setMultiplePayments] = useState(false);
    const [perBranchMethods, setPerBranchMethods] = useState(false);
    const [payLater, setPayLater] = useState(false);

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
    ];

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
                            />
                        </div>
                    </div>
                ))}
                <div className="flex justify-end pt-4 border-t mt-3">
                    <Button size="sm" disabled tooltip={t('saveComingSoon')}>
                        {t('save')}
                    </Button>
                </div>
            </BaseCardContent>
        </BaseCard>
    );
}
