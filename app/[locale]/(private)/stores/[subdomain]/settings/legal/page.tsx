import { redirect } from 'next/navigation';
import { getLocale, getTranslations } from 'next-intl/server';

import { StoreLegalDocType } from '@prisma/client';

import { getStoreHeaderAction } from '@/features/stores/actions/get-store-header.action';
import { getStoreLegalContentAction } from '@/features/stores/actions/get-store-legal-content.action';
import { StoreLegalEditForm } from '@/features/stores/components/settings/legal/store-legal-edit-form';
import type { StorefrontPageProps } from '@/features/stores/types';

import type { Metadata } from 'next';

export async function generateMetadata(): Promise<Metadata> {
    const t = await getTranslations('store.settings.legal');
    return { title: t('title'), description: t('description') };
}

export default async function StoreLegalPage({ params }: StorefrontPageProps) {
    const { subdomain } = await params;

    const storeResult = await getStoreHeaderAction(subdomain);

    if (storeResult.hasError || !storeResult.payload) {
        const locale = await getLocale();
        redirect(`/${locale}/stores`);
    }

    const storeId = storeResult.payload.id;

    // Fetch the store's published sales terms (null if not yet published)
    const legalResult = await getStoreLegalContentAction(storeId, StoreLegalDocType.SALES_TERMS);
    const initialContent = legalResult.payload?.content ?? null;

    const t = await getTranslations('store.settings.legal');

    return (
        <div className="flex flex-col gap-6">
            <div>
                <h1 className="text-xl font-semibold">{t('title')}</h1>
                <p className="text-sm text-muted-foreground mt-1">{t('description')}</p>
            </div>
            <StoreLegalEditForm storeId={storeId} initialContent={initialContent} />
        </div>
    );
}
