import { getStoreCheckoutSettingsAction } from '@/features/stores/actions/get-store-checkout-settings.action';
import { ReservationDeadlinesCard } from '@/features/stores/components/settings/payments/reservation-deadlines-card';
import type { PaymentsMinimumsTaxesSectionProps } from '@/features/stores/types/components';

export async function PaymentsReservationDeadlinesSection({ storeId }: PaymentsMinimumsTaxesSectionProps) {
    const result = await getStoreCheckoutSettingsAction(storeId);
    if (result.hasError || !result.payload) return null;

    return <ReservationDeadlinesCard storeId={storeId} checkoutSettings={result.payload} />;
}
