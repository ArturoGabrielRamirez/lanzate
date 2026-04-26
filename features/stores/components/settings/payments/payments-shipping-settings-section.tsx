import { getStoreCheckoutSettingsAction } from '@/features/stores/actions/get-store-checkout-settings.action';
import { ShippingSettingsCard } from '@/features/stores/components/settings/payments/shipping-settings-card';
import type { PaymentsShippingSettingsSectionProps } from '@/features/stores/types/components';

export async function PaymentsShippingSettingsSection({ storeId }: PaymentsShippingSettingsSectionProps) {
    const result = await getStoreCheckoutSettingsAction(storeId);

    if (result.hasError || !result.payload) return null;

    return <ShippingSettingsCard storeId={storeId} checkoutSettings={result.payload} />;
}
