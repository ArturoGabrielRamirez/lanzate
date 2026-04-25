import { redirect } from "next/navigation";
import { getLocale } from "next-intl/server";

import { GeneralSettingsContent } from "@/features/stores/components/settings/general/general-settings-content";
import { getStoreGeneralSettingsData } from "@/features/stores/data";

export async function GeneralSettingsFetcher({ storeId }: { storeId: string }) {
  const settings = await getStoreGeneralSettingsData(storeId);

  if (!settings) {
    const locale = await getLocale();
    redirect(`/${locale}/stores`);
  }

  return (
    <GeneralSettingsContent storeId={storeId} initialSettings={settings} />
  );
}
