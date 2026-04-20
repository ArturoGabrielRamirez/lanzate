import { getTranslations } from 'next-intl/server';

import { Title } from '@/features/global/components/typography/title/title';
import { getStorePaymentSettingsAction } from '@/features/stores/actions/get-store-payment-settings.action';
import { BranchPaymentCard } from '@/features/stores/components/settings/payments/branch-payment-card';
import type { PaymentsBranchesSectionProps } from '@/features/stores/types/components';

export async function PaymentsBranchesSection({ storeId, subdomain }: PaymentsBranchesSectionProps) {
    const [t, result] = await Promise.all([
        getTranslations('store.settings.payments.branchMethods'),
        getStorePaymentSettingsAction(storeId),
    ]);

    if (result.hasError || !result.payload) return null;

    return (
        <div className="flex flex-col gap-3">
            <div className="flex items-center gap-2">
                <Title size="xs">{t('title')}</Title>
                <span className="text-xs text-muted-foreground bg-muted rounded-full px-2 py-0.5">
                    {result.payload.length}
                </span>
            </div>

            {result.payload.map((branch) => (
                <BranchPaymentCard
                    key={branch.id}
                    branch={branch}
                    storeId={storeId}
                    subdomain={subdomain}
                />
            ))}
        </div>
    );
}
