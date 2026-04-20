import { getStorePosDisplaySettingsAction } from '@/features/stores/actions/get-store-pos-display-settings.action';
import { PosDisplayCard } from '@/features/stores/components/settings/pos/pos-display-card';
import type { PosCardFetcherProps } from '@/features/stores/types/pos-settings.types';

export async function PosDisplayCardFetcher({ storeId }: PosCardFetcherProps) {
    const result = await getStorePosDisplaySettingsAction(storeId);
    if (result.hasError || !result.payload) return null;
    return <PosDisplayCard storeId={storeId} settings={result.payload} />;
}
