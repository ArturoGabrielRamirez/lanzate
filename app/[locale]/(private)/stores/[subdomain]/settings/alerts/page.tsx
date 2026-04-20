import { redirect } from 'next/navigation';
import { getLocale } from 'next-intl/server';

import { getStoreAlertSettingsAction } from '@/features/stores/actions/get-store-alert-settings.action';
import { getStoreHeaderAction } from '@/features/stores/actions/get-store-header.action';
import { AlertSettingsContent } from '@/features/stores/components/settings/alerts/alert-settings-content';
import type { StorefrontPageProps } from '@/features/stores/types';

import type { Metadata } from 'next';

export const metadata: Metadata = {
    title: 'Alertas',
    description: 'Configurá las notificaciones y alertas de tu tienda',
};

export default async function StoreAlertsPage({ params }: StorefrontPageProps) {
    const { subdomain } = await params;

    const storeResult = await getStoreHeaderAction(subdomain);

    if (storeResult.hasError || !storeResult.payload) {
        const locale = await getLocale();
        redirect(`/${locale}/stores`);
    }

    const storeId = storeResult.payload.id;

    const settingsResult = await getStoreAlertSettingsAction(storeId);

    if (settingsResult.hasError || !settingsResult.payload) {
        const locale = await getLocale();
        redirect(`/${locale}/stores`);
    }

    return (
        <AlertSettingsContent
            storeId={storeId}
            settings={settingsResult.payload}
        />
    );
}
