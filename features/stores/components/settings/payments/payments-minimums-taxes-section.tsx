import { getStoreCheckoutSettingsAction } from "@/features/stores/actions/get-store-checkout-settings.action";
import { getStoreTaxRateAction } from "@/features/stores/actions/get-store-tax-rate.action";
import { MinimumsTaxesCard } from "@/features/stores/components/settings/payments/minimums-taxes-card";
import type { PaymentsMinimumsTaxesSectionProps } from "@/features/stores/types/components";

export async function PaymentsMinimumsTaxesSection({
  storeId,
}: PaymentsMinimumsTaxesSectionProps) {
  const [checkoutSettingsResult, taxRateResult] = await Promise.all([
    getStoreCheckoutSettingsAction(storeId),
    getStoreTaxRateAction(storeId),
  ]);

  if (
    checkoutSettingsResult.hasError ||
    !checkoutSettingsResult.payload ||
    taxRateResult.hasError ||
    taxRateResult.payload === null ||
    taxRateResult.payload === undefined
  )
    return null;

  return (
    <MinimumsTaxesCard
      storeId={storeId}
      checkoutSettings={checkoutSettingsResult.payload}
      initialTaxRate={taxRateResult.payload}
    />
  );
}
