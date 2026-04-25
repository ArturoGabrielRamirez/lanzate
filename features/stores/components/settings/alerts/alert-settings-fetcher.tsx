import { getStoreAlertSettingsAction } from '@/features/stores/actions/get-store-alert-settings.action';
import { AlertSettingsContent } from '@/features/stores/components/settings/alerts/alert-settings-content';

export async function AlertSettingsFetcher({ storeId }: { storeId: string }) {
    const result = await getStoreAlertSettingsAction(storeId);
    if (result.hasError || !result.payload) return null;
    return <AlertSettingsContent storeId={storeId} settings={result.payload} />;
}
