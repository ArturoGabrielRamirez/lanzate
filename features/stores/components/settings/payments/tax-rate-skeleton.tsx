'use client';

import { Percent } from 'lucide-react';
import { useTranslations } from 'next-intl';

import {
    BaseCard,
    BaseCardContent,
    BaseCardHeader,
} from '@/features/global/components/base-card';
import { Text } from '@/features/global/components/typography/text/text';
import { Skeleton } from '@/features/shadcn/components/ui/skeleton';

export function TaxRateSkeleton() {
    const t = useTranslations('store.settings.payments.taxRate');

    return (
        <BaseCard variant="default" rounded="md" grainy>
            <BaseCardHeader
                title={t('title')}
                description={t('description')}
                icon={
                    <span className="rounded-full p-1.5 md:p-2 block bg-primary/30">
                        <Percent className="size-4 md:size-5 text-primary" />
                    </span>
                }
            />
            <BaseCardContent className="pt-0 flex flex-col gap-1">
                <div className="flex items-center justify-between gap-4">
                    <div className="space-y-0.5">
                        <Text size="sm" className="font-medium">{t('field.label')}</Text>
                        <Text size="xs" className="text-muted-foreground">{t('field.description')}</Text>
                    </div>
                    <Skeleton className="h-6 w-11 rounded-full" />
                </div>
            </BaseCardContent>
        </BaseCard>
    );
}
