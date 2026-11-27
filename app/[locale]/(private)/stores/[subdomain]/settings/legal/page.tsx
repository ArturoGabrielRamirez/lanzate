import { StoreLegalDocType } from '@prisma/client';
import { getTranslations } from 'next-intl/server';


import { requireAuth } from '@/features/auth/utils';
import { Text } from '@/features/global/components/typography/text/text';
import { Title } from '@/features/global/components/typography/title/title';
import { StoreLegalEditForm } from '@/features/stores/components/settings/legal/store-legal-edit-form';
import { StoreAccessDenied } from '@/features/stores/components/store-access-denied';
import { getStoreLegalContentData } from '@/features/stores/data/get-store-legal-content.data';
import { checkStoreAccess } from '@/features/stores/services/require-store-access.service';
import type { StorefrontPageProps } from '@/features/stores/types';

import type { Metadata } from 'next';

export async function generateMetadata(): Promise<Metadata> {
    const t = await getTranslations('store.settings.legal');
    return { title: t('title'), description: t('description') };
}

export default async function StoreLegalPage({ params }: StorefrontPageProps) {
    const { subdomain, locale } = await params;

    const { dbUser } = await requireAuth();
    const { accessContext, hasPermission } = await checkStoreAccess(subdomain, dbUser.id, 'can_manage_store');

    if (!hasPermission) {
        return <StoreAccessDenied storeName={accessContext.store.name} backHref={`/${locale}/stores/${subdomain}`} />;
    }

    const legalContent = await getStoreLegalContentData(accessContext.store.id, StoreLegalDocType.SALES_TERMS);
    const initialContent = legalContent?.content ?? null;

    const t = await getTranslations('store.settings.legal');

    return (
        <div className="flex flex-col gap-6 flex-1 min-h-0">
            <div className="shrink-0">
                <Title as="h1" size="sm">{t('title')}</Title>
                <Text size="xs" className="mt-1">{t('description')}</Text>
            </div>
            <StoreLegalEditForm storeId={accessContext.store.id} initialContent={initialContent} />
        </div>
    );
}
