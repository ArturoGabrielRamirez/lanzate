import { redirect } from 'next/navigation';
import { getLocale, getTranslations } from 'next-intl/server';

import { getStoreCheckoutSettingsAction } from '@/features/stores/actions/get-store-checkout-settings.action';
import { getStoreHeaderAction } from '@/features/stores/actions/get-store-header.action';
import { getStorePaymentSettingsAction } from '@/features/stores/actions/get-store-payment-settings.action';
import { PaymentsPageContent } from '@/features/stores/components/settings/payments/payments-page-content';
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

    const [branchesResult, checkoutSettingsResult] = await Promise.all([
        getStorePaymentSettingsAction(storeId),
        getStoreCheckoutSettingsAction(storeId),
    ]);

    const branches = branchesResult.hasError ? [] : (branchesResult.payload ?? []);

    if (checkoutSettingsResult.hasError || !checkoutSettingsResult.payload) {
        const locale = await getLocale();
        redirect(`/${locale}/stores`);
    }

    return (
        <PaymentsPageContent
            storeId={storeId}
            subdomain={subdomain}
            branches={branches}
            checkoutSettings={checkoutSettingsResult.payload}
            taxRate={storeResult.payload.taxRate}
        />
    );
}
