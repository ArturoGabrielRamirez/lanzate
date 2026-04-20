import {
    BaseCard,
    BaseCardContent,
    BaseCardHeader,
} from '@/features/global/components/base-card';
import { Skeleton } from '@/features/shadcn/components/ui/skeleton';

function MinimumOrderSkeleton() {
    return (
        <BaseCard variant="default" rounded="md" grainy>
            <BaseCardHeader
                title={<Skeleton className="h-4 w-36" />}
                icon={<Skeleton className="size-8 rounded-full" />}
            />
            <BaseCardContent className="pt-0 flex flex-col gap-1">
                <div className="flex items-center justify-between gap-4">
                    <div className="space-y-1.5">
                        <Skeleton className="h-3.5 w-32" />
                        <Skeleton className="h-3 w-48" />
                    </div>
                    <Skeleton className="h-6 w-11 rounded-full" />
                </div>
            </BaseCardContent>
        </BaseCard>
    );
}

function TaxRateSkeleton() {
    return (
        <BaseCard variant="default" rounded="md" grainy>
            <BaseCardHeader
                title={<Skeleton className="h-4 w-24" />}
                description={<Skeleton className="h-3 w-40" />}
                icon={<Skeleton className="size-8 rounded-full" />}
            />
            <BaseCardContent className="pt-0 flex flex-col gap-1">
                <div className="flex items-center justify-between gap-4">
                    <div className="space-y-1.5">
                        <Skeleton className="h-3.5 w-28" />
                        <Skeleton className="h-3 w-52" />
                    </div>
                    <Skeleton className="h-6 w-11 rounded-full" />
                </div>
            </BaseCardContent>
        </BaseCard>
    );
}

export function PaymentsMinimumsTaxesSkeleton() {
    return (
        <div className="flex flex-col gap-6">
            <MinimumOrderSkeleton />
            <TaxRateSkeleton />
        </div>
    );
}
