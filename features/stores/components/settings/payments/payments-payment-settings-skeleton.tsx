import {
    BaseCard,
    BaseCardContent,
    BaseCardHeader,
} from '@/features/global/components/base-card';
import { Skeleton } from '@/features/shadcn/components/ui/skeleton';

export function PaymentsPaymentSettingsSkeleton() {
    return (
        <BaseCard variant="default" rounded="md" grainy>
            <BaseCardHeader
                title={<Skeleton className="h-4 w-36" />}
                icon={<Skeleton className="size-8 rounded-full" />}
            />
            <BaseCardContent className="pt-0 flex flex-col gap-1">
                {Array.from({ length: 4 }).map((_, index) => (
                    <div key={index}>
                        {index > 0 && <div className="border-t my-3" />}
                        <div className="flex items-center justify-between gap-4">
                            <div className="space-y-1.5">
                                <Skeleton className="h-3.5 w-32" />
                                <Skeleton className="h-3 w-48" />
                            </div>
                            <Skeleton className="h-6 w-11 rounded-full" />
                        </div>
                    </div>
                ))}
                <div className="border-t my-3" />
                <div className="flex justify-end">
                    <Skeleton className="h-8 w-24 rounded-lg" />
                </div>
            </BaseCardContent>
        </BaseCard>
    );
}
