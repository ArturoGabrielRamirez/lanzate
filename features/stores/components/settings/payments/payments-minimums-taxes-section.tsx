import { getStoreCheckoutSettingsAction } from '@/features/stores/actions/get-store-checkout-settings.action';
import { getStoreTaxRateAction } from '@/features/stores/actions/get-store-tax-rate.action';
import { MinimumOrderCard } from '@/features/stores/components/settings/payments/minimum-order-card';
import { TaxRateCard } from '@/features/stores/components/settings/payments/tax-rate-card';
import type { PaymentsMinimumsTaxesSectionProps } from '@/features/stores/types/components';

export async function PaymentsMinimumsTaxesSection({ storeId }: PaymentsMinimumsTaxesSectionProps) {
    const [checkoutSettingsResult, taxRateResult] = await Promise.all([
        getStoreCheckoutSettingsAction(storeId),
        getStoreTaxRateAction(storeId),
    ]);

    const hasCheckoutSettings = !checkoutSettingsResult.hasError && !!checkoutSettingsResult.payload;
    const hasTaxRate = !taxRateResult.hasError && taxRateResult.payload !== null && taxRateResult.payload !== undefined;

    if (!hasCheckoutSettings && !hasTaxRate) return null;

    return (
        <div className="flex flex-col gap-6">
            {hasCheckoutSettings && checkoutSettingsResult.payload && (
                <MinimumOrderCard storeId={storeId} checkoutSettings={checkoutSettingsResult.payload} />
            )}
            {hasTaxRate && taxRateResult.payload !== null && taxRateResult.payload !== undefined && (
                <TaxRateCard storeId={storeId} initialTaxRate={taxRateResult.payload} />
            )}
        </div>
    );
}
