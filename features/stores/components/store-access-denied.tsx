import { ShieldOff } from 'lucide-react';
import { getTranslations } from 'next-intl/server';
import Link from 'next/link';

import { Button } from '@/features/global/components/button/button';
import { Item } from '@/features/global/components/item/item';

interface StoreAccessDeniedProps {
    storeName: string;
    backHref: string;
}

export async function StoreAccessDenied({ storeName, backHref }: StoreAccessDeniedProps) {
    const t = await getTranslations('store.accessDenied');

    return (
        <div className="flex flex-1 flex-col items-center justify-center gap-4">
            <Item
                className="max-w-sm"
                variant="default"
                layout="vertical"
                icon={<ShieldOff className="h-4 w-4" />}
                label={t('title')}
                description={t('description', { storeName })}
                iconVariant="muted"
                size="lg"
            />
            <Button variant="outline" size="sm" asChild>
                <Link href={backHref}>{t('backToDashboard')}</Link>
            </Button>
        </div>
    );
}
