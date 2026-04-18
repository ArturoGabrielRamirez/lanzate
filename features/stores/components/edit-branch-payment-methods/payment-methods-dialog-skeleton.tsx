"use client";

import { Skeleton } from "@/features/shadcn/components/ui/skeleton";

export function PaymentMethodsDialogSkeleton() {
    return (
        <div className="p-4 md:p-6 space-y-3">
            <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
                {Array.from({ length: 5 }).map((_, i) => (
                    <Skeleton key={i} className="h-14 rounded-lg" />
                ))}
            </div>
            <Skeleton className="h-9 w-full rounded-md" />
        </div>
    );
}
