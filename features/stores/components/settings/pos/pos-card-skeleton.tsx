import {
    BaseCard,
    BaseCardContent,
    BaseCardHeader,
} from '@/features/global/components/base-card';
import { Skeleton } from '@/features/shadcn/components/ui/skeleton';

export function PosCardSkeleton() {
    return (
        <BaseCard variant="default" rounded="md" grainy>
            <BaseCardHeader
                title={<Skeleton className="h-4 w-32" />}
                icon={<Skeleton className="size-8 rounded-full" />}
            />
            <BaseCardContent className="pt-0 flex flex-col gap-4">
                {Array.from({ length: 3 }).map((_, i) => (
                    <div key={i} className={i > 0 ? 'border-t pt-3' : ''}>
                        <div className="flex items-center justify-between gap-4">
                            <div className="space-y-1.5">
                                <Skeleton className="h-3.5 w-28" />
                                <Skeleton className="h-3 w-48" />
                            </div>
                            <Skeleton className="h-8 w-24 rounded-lg" />
                        </div>
                    </div>
                ))}
            </BaseCardContent>
        </BaseCard>
    );
}
