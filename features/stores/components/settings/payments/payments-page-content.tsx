'use client';

import { useTranslations } from 'next-intl';

import { Title } from '@/features/global/components/typography/title/title';
import { BranchPaymentCard } from '@/features/stores/components/settings/payments/branch-payment-card';
import { PaymentSettingsToggles } from '@/features/stores/components/settings/payments/payment-settings-toggles';
import { TaxRateCard } from '@/features/stores/components/settings/payments/tax-rate-card';
import type { PaymentsPageContentProps } from '@/features/stores/types/components';

export function PaymentsPageContent({ storeId, subdomain, branches, checkoutSettings, taxRate }: PaymentsPageContentProps) {
    const t = useTranslations('store.settings.payments.branchMethods');

    return (
        <div className="grid lg:grid-cols-2 gap-6">
            <div className="flex flex-col gap-6">
                <PaymentSettingsToggles storeId={storeId} checkoutSettings={checkoutSettings} />
                <TaxRateCard storeId={storeId} initialTaxRate={taxRate} />
            </div>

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
                        subdomain={subdomain}
                    />
                ))}
            </div>
        </div>
    );
}
