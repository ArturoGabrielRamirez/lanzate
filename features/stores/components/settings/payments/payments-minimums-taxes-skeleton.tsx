import { MinimumOrderSkeleton } from "@/features/stores/components/settings/payments/minimum-order-skeleton";
import { TaxRateSkeleton } from "@/features/stores/components/settings/payments/tax-rate-skeleton";

export function PaymentsMinimumsTaxesSkeleton() {
  return (
    <div className="flex flex-col gap-6">
      <MinimumOrderSkeleton />
      <TaxRateSkeleton />
    </div>
  );
}
