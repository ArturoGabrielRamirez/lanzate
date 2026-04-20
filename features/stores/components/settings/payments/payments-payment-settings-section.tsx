import { getStoreCheckoutSettingsAction } from '@/features/stores/actions/get-store-checkout-settings.action';
import { PaymentSettingsCard } from '@/features/stores/components/settings/payments/payment-settings-card';
import type { PaymentsPaymentSettingsSectionProps } from '@/features/stores/types/components';

export async function PaymentsPaymentSettingsSection({ storeId }: PaymentsPaymentSettingsSectionProps) {
    const result = await getStoreCheckoutSettingsAction(storeId);

    if (result.hasError || !result.payload) return null;

    return <PaymentSettingsCard storeId={storeId} checkoutSettings={result.payload} />;
}
