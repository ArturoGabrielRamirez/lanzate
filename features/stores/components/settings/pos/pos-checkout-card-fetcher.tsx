import { getStorePosCheckoutSettingsAction } from '@/features/stores/actions/get-store-pos-checkout-settings.action';
import { PosCheckoutCard } from '@/features/stores/components/settings/pos/pos-checkout-card';
import type { PosCardFetcherProps } from '@/features/stores/types/pos-settings.types';

export async function PosCheckoutCardFetcher({ storeId }: PosCardFetcherProps) {
    
    const result = await getStorePosCheckoutSettingsAction(storeId);
    
    if (result.hasError || !result.payload) return null;

    return <PosCheckoutCard storeId={storeId} settings={result.payload} />;
}
