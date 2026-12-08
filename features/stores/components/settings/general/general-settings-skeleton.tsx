"use client";

import { Globe, Store } from "lucide-react";
import { useTranslations } from "next-intl";

import { Item } from "@/features/global/components/item/item";
import { SettingsSection } from "@/features/global/components/settings-section";
import { Skeleton } from "@/features/shadcn/components/ui/skeleton";
import { WhatsappConnectCardSkeleton } from "@/features/whatsapp-bot/components/whatsapp-connect-card-skeleton";

/** Same frame as GeneralSettingsFetcher: the store details card, the access card and the WhatsApp card, with the same spacing. */
export function GeneralSettingsSkeleton() {
  const t = useTranslations("store.settings.general");

  return (
    <div className="flex flex-col gap-4">
      <div className="flex flex-col gap-4">
        <SettingsSection tag={t("basicInfo.tag")} title={t("basicInfo.title")} description={t("basicInfo.description")}>
          <Skeleton className="h-9 w-full" />
          <Skeleton className="h-20 w-full" />
        </SettingsSection>
        <SettingsSection tag={t("access.tag")} title={t("access.title")} description={t("access.description")}>
          <Item
            variant="ghost" rounded="none" padding="none" size="sm"
            icon={<Store />} iconVariant="primary" iconSize="xs" iconRounded="control"
            label={t("pauseTeam.label")}
            description={<Skeleton className="h-3 w-48 mt-0.5" />}
            suffix={<Skeleton className="h-5 w-10" />}
          />
          <Item
            variant="ghost" rounded="none" padding="none" size="sm"
            icon={<Globe />} iconVariant="primary" iconSize="xs" iconRounded="control"
            label={t("storefrontEnabled.label")}
            description={<Skeleton className="h-3 w-48 mt-0.5" />}
            suffix={<Skeleton className="h-5 w-10" />}
          />
        </SettingsSection>
      </div>
      <WhatsappConnectCardSkeleton />
    </div>
  );
}
