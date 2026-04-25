import { getStoreCheckoutSettingsAction } from "@/features/stores/actions/get-store-checkout-settings.action";
import { getStorePaymentSettingsAction } from "@/features/stores/actions/get-store-payment-settings.action";
import { PaymentSettingsCard } from "@/features/stores/components/settings/payments/payment-settings-card";
import type { PaymentsPaymentSettingsSectionProps } from "@/features/stores/types/components";

export async function PaymentsPaymentSettingsSection({
  storeId,
  subdomain,
}: PaymentsPaymentSettingsSectionProps) {
  const [checkoutResult, branchesResult] = await Promise.all([
    getStoreCheckoutSettingsAction(storeId),
    getStorePaymentSettingsAction(storeId),
  ]);

  if (checkoutResult.hasError || !checkoutResult.payload) return null;

  return (
    <PaymentSettingsCard
      storeId={storeId}
      subdomain={subdomain}
      checkoutSettings={checkoutResult.payload}
      branches={branchesResult.payload ?? []}
    />
  );
}
