import { BaseCard, BaseCardContent, BaseCardHeader } from '@/features/global/components/base-card';
import { Skeleton } from '@/features/shadcn/components/ui/skeleton';

function AlertCardSkeleton() {
    return (
        <BaseCard variant="default" rounded="md" grainy>
            <BaseCardHeader
                title={<Skeleton className="h-4 w-32" />}
                icon={<Skeleton className="size-8 rounded-full" />}
            />
            <BaseCardContent className="pt-0 flex flex-col gap-4">
                <div className="flex items-center justify-between gap-4">
                    <div className="space-y-1.5">
                        <Skeleton className="h-3.5 w-28" />
                        <Skeleton className="h-3 w-48" />
                    </div>
                    <Skeleton className="h-6 w-10 rounded-full" />
                </div>
            </BaseCardContent>
        </BaseCard>
    );
}

export function AlertSettingsSkeleton() {
    return (
        <div className="grid lg:grid-cols-2 gap-6">
            <div className="lg:col-span-2">
                <BaseCard variant="default" rounded="md" grainy>
                    <BaseCardContent className="flex items-center justify-between gap-4">
                        <div className="flex items-center gap-3">
                            <Skeleton className="size-8 rounded-full" />
                            <div className="space-y-1.5">
                                <Skeleton className="h-4 w-36" />
                                <Skeleton className="h-3 w-52" />
                            </div>
                        </div>
                        <Skeleton className="h-6 w-10 rounded-full" />
                    </BaseCardContent>
                </BaseCard>
            </div>
            {Array.from({ length: 4 }).map((_, i) => (
                <AlertCardSkeleton key={i} />
            ))}
        </div>
    );
}
