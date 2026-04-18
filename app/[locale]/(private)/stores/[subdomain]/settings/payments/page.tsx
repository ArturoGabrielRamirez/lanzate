import { redirect } from 'next/navigation';
import { getLocale } from 'next-intl/server';

import { getStoreHeaderAction } from '@/features/stores/actions/get-store-header.action';
import { getStorePaymentSettingsAction } from '@/features/stores/actions/get-store-payment-settings.action';
import { PaymentsPageContent } from '@/features/stores/components/settings/payments/payments-page-content';
import type { StorefrontPageProps } from '@/features/stores/types';

import type { Metadata } from 'next';

export const metadata: Metadata = {
    title: 'Pagos',
    description: 'Configurá los medios de pago de tu tienda',
};

export default async function StorePaymentsPage({ params }: StorefrontPageProps) {
    const { subdomain } = await params;

    const storeResult = await getStoreHeaderAction(subdomain);

    if (storeResult.hasError || !storeResult.payload) {
        const locale = await getLocale();
        redirect(`/${locale}/stores`);
    }

    const storeId = storeResult.payload.id;
    const branchesResult = await getStorePaymentSettingsAction(storeId);
    const branches = branchesResult.hasError ? [] : (branchesResult.payload ?? []);

    return (
        <PaymentsPageContent
            storeId={storeId}
            branches={branches}
        />
    );
}
