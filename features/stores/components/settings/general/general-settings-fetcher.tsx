import { redirect } from "next/navigation";
import { getLocale } from "next-intl/server";

import { checkQuotaService } from "@/features/ai-assistant/services/check-quota.service";
import { getSubscriptionByUserIdData } from "@/features/billing/data/getSubscriptionByUserId.data";
import { GeneralSettingsContent } from "@/features/stores/components/settings/general/general-settings-content";
import { StoreBasicInfoCard } from "@/features/stores/components/settings/general/store-basic-info-card";
import { getStoreGeneralSettingsData } from "@/features/stores/data";
import { WhatsappConnectCard } from "@/features/whatsapp-bot/components";
import { prisma } from "@/lib/prisma";

export async function GeneralSettingsFetcher({ storeId }: { storeId: string }) {
  const settings = await getStoreGeneralSettingsData(storeId);

  if (!settings) {
    const locale = await getLocale();
    redirect(`/${locale}/stores`);
  }

  // Fetch store owner and quota status for the WhatsApp connect card
  const store = await prisma.store.findUnique({
    where: { id: storeId },
    select: { ownerId: true, subdomain: true },
  });

  let quotaStatus = null;
  if (store) {
    const subscription = await getSubscriptionByUserIdData(store.ownerId);
    const planType = subscription?.accountType ?? "FREE";
    quotaStatus = await checkQuotaService({
      userId: store.ownerId,
      planType,
    });
  }

  return (
    <div className="flex flex-col gap-4">
      <StoreBasicInfoCard
        storeId={storeId}
        initialValues={{ name: settings.name, description: settings.description }}
      />
      <GeneralSettingsContent
        storeId={storeId}
        initialSettings={{
          isEnabled: settings.isEnabled,
          storefrontEnabled: settings.storefrontEnabled,
        }}
      />
      {store && (
        <WhatsappConnectCard
          storeSubdomain={store.subdomain}
          quotaStatus={quotaStatus}
        />
      )}
    </div>
  );
}
