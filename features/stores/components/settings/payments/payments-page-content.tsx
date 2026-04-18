'use client';

import { useTranslations } from 'next-intl';

import { Title } from '@/features/global/components/typography/title/title';
import { BranchPaymentCard } from '@/features/stores/components/settings/payments/branch-payment-card';
import { PaymentSettingsToggles } from '@/features/stores/components/settings/payments/payment-settings-toggles';
import type { PaymentsPageContentProps } from '@/features/stores/types/components';

export function PaymentsPageContent({ storeId, branches }: PaymentsPageContentProps) {
    const t = useTranslations('store.settings.payments.branchMethods');

    return (
        <div className="flex flex-col gap-6 p-4 md:p-6 max-w-3xl">
            <PaymentSettingsToggles />

            <div className="flex flex-col gap-3">
                <div className="flex items-center gap-2">
                    <Title size="xs">{t('title')}</Title>
                    <span className="text-xs text-muted-foreground bg-muted rounded-full px-2 py-0.5">
                        {branches.length}
                    </span>
                </div>

                {branches.map((branch) => (
                    <BranchPaymentCard
                        key={branch.id}
                        branch={branch}
                        storeId={storeId}
                    />
                ))}
            </div>
        </div>
    );
}
