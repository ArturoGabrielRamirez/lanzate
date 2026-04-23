'use client';

import { SlidersHorizontal } from 'lucide-react';
import { useTranslations } from 'next-intl';

import { Text } from '@/features/global/components/typography/text/text';

export function GeneralSettingsContent() {
    const t = useTranslations('store.settings.general');

    return (
        <div className="flex flex-col items-center justify-center gap-3 py-16 text-center">
            <span className="rounded-full bg-muted p-3">
                <SlidersHorizontal className="size-5 text-muted-foreground" />
            </span>
            <Text size="sm" className="font-medium">{t('title')}</Text>
            <Text size="xs" className="text-muted-foreground max-w-xs">{t('description')}</Text>
        </div>
    );
}
