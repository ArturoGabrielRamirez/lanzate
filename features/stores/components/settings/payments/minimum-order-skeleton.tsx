'use client';

import { HandCoins } from 'lucide-react';
import { useTranslations } from 'next-intl';

import {
    BaseCard,
    BaseCardContent,
    BaseCardHeader,
} from '@/features/global/components/base-card';
import { Text } from '@/features/global/components/typography/text/text';
import { Skeleton } from '@/features/shadcn/components/ui/skeleton';

export function MinimumOrderSkeleton() {
    const t = useTranslations('store.settings.payments.globalSettings');

    return (
        <BaseCard variant="default" rounded="md" grainy>
            <BaseCardHeader
                title={t('minimumOrder.title')}
                icon={
                    <span className="rounded-full p-1.5 md:p-2 block bg-primary/30">
                        <HandCoins className="size-4 md:size-5 text-primary" />
                    </span>
                }
            />
            <BaseCardContent className="pt-0 flex flex-col gap-1">
                <div className="flex items-center justify-between gap-4">
                    <div className="space-y-0.5">
                        <Text size="sm" className="font-medium">{t('minimumOrder.label')}</Text>
                        <Text size="xs" className="text-muted-foreground">{t('minimumOrder.description')}</Text>
                    </div>
                    <Skeleton className="h-6 w-11 rounded-full" />
                </div>
            </BaseCardContent>
        </BaseCard>
    );
}
