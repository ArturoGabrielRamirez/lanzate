'use client';

import { useTranslations } from 'next-intl';

import { Title } from '@/features/global/components/typography/title/title';
import { Skeleton } from '@/features/shadcn/components/ui/skeleton';

export function PaymentsBranchesSkeleton() {
    const t = useTranslations('store.settings.payments.branchMethods');

    return (
        <div className="flex flex-col gap-3">
            <div className="flex items-center gap-2">
                <Title size="xs">{t('title')}</Title>
                <Skeleton className="h-5 w-6 rounded-full" />
            </div>

            {Array.from({ length: 3 }).map((_, index) => (
                <div
                    key={index}
                    className="flex items-start justify-between gap-4 rounded-md border border-border/60 bg-background/60 p-4"
                >
                    <div className="flex-1 space-y-3">
                        <Skeleton className="h-4 w-44" />
                        <Skeleton className="h-3 w-56" />
                        <div className="flex flex-wrap gap-1.5">
                            <Skeleton className="h-6 w-16 rounded-full" />
                            <Skeleton className="h-6 w-20 rounded-full" />
                            <Skeleton className="h-6 w-14 rounded-full" />
                        </div>
                    </div>
                    <Skeleton className="h-8 w-24 rounded-lg" />
                </div>
            ))}
        </div>
    );
}
