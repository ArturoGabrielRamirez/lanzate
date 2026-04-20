import { redirect } from 'next/navigation';
import { getLocale, getTranslations } from 'next-intl/server';
import { Suspense } from 'react';

import { getStoreHeaderAction } from '@/features/stores/actions/get-store-header.action';
import { PaymentsBranchesSection } from '@/features/stores/components/settings/payments/payments-branches-section';
import { PaymentsBranchesSkeleton } from '@/features/stores/components/settings/payments/payments-branches-skeleton';
import { PaymentsMinimumsTaxesSection } from '@/features/stores/components/settings/payments/payments-minimums-taxes-section';
import { PaymentsMinimumsTaxesSkeleton } from '@/features/stores/components/settings/payments/payments-minimums-taxes-skeleton';
import { PaymentsPaymentSettingsSection } from '@/features/stores/components/settings/payments/payments-payment-settings-section';
import { PaymentsPaymentSettingsSkeleton } from '@/features/stores/components/settings/payments/payments-payment-settings-skeleton';
import { PaymentsShippingSettingsSection } from '@/features/stores/components/settings/payments/payments-shipping-settings-section';
import { PaymentsShippingSettingsSkeleton } from '@/features/stores/components/settings/payments/payments-shipping-settings-skeleton';
import type { StorefrontPageProps } from '@/features/stores/types';

import type { Metadata } from 'next';

export async function generateMetadata(): Promise<Metadata> {
    const t = await getTranslations('store.settings.payments');
    return { title: t('title'), description: t('description') };
}

export default async function StorePaymentsPage({ params }: StorefrontPageProps) {
    const { subdomain } = await params;

    const storeResult = await getStoreHeaderAction(subdomain);

    if (storeResult.hasError || !storeResult.payload) {
        const locale = await getLocale();
        redirect(`/${locale}/stores`);
    }

    const storeId = storeResult.payload.id;

    return (
        <div className="grid gap-6 lg:grid-cols-2">
            <div className="flex flex-col gap-6">
                <Suspense fallback={<PaymentsPaymentSettingsSkeleton />}>
                    <PaymentsPaymentSettingsSection storeId={storeId} />
                </Suspense>
                <Suspense fallback={<PaymentsShippingSettingsSkeleton />}>
                    <PaymentsShippingSettingsSection storeId={storeId} />
                </Suspense>
                <Suspense fallback={<PaymentsMinimumsTaxesSkeleton />}>
                    <PaymentsMinimumsTaxesSection storeId={storeId} />
                </Suspense>
            </div>
            <Suspense fallback={<PaymentsBranchesSkeleton />}>
                <PaymentsBranchesSection storeId={storeId} subdomain={subdomain} />
            </Suspense>
        </div>
    );
}
