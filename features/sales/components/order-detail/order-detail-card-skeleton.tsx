import type { OrderDetailCardSkeletonProps } from '@/features/sales/types/order-detail.types';
import { Skeleton } from '@/features/shadcn/components/ui/skeleton';

export function OrderDetailCardSkeleton({ className }: OrderDetailCardSkeletonProps) {
  return <Skeleton className={`w-full rounded-xl ${className ?? 'h-72'}`} />;
}
