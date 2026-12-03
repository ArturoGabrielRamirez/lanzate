"use client";

import { Globe, Store } from "lucide-react";
import { useTranslations } from "next-intl";

import {
  BaseCard,
  BaseCardContent,
  BaseCardHeader,
} from "@/features/global/components/base-card";
import { Item } from "@/features/global/components/item/item";
import { Skeleton } from "@/features/shadcn/components/ui/skeleton";
import { WhatsappConnectCardSkeleton } from "@/features/whatsapp-bot/components/whatsapp-connect-card-skeleton";

/** Same frame as GeneralSettingsFetcher: the store details card, the access card and the WhatsApp card, with the same spacing. */
export function GeneralSettingsSkeleton() {
  const t = useTranslations("store.settings.general");

  return (
    <div className="flex flex-col gap-4">
      <div className="flex flex-col gap-4">
        <BaseCard divided rounded="md" grainy>
          <BaseCardHeader
            title={t("basicInfo.title")}
            description={t("basicInfo.description")}
            icon={<Store />}
          />
          <BaseCardContent className="flex flex-col gap-4">
            <Skeleton className="h-9 w-full" />
            <Skeleton className="h-20 w-full" />
          </BaseCardContent>
        </BaseCard>
        <BaseCard divided rounded="md" grainy>
          <BaseCardHeader
            title={t("access.title")}
            description={t("access.description")}
            icon={<Store />}
          />
          <BaseCardContent className="flex flex-col gap-3">
            <Item
              variant="ghost" rounded="md" padding="md" size="sm" grainy
              icon={<Store />} iconVariant="primary"
              label={t("pauseTeam.label")}
              description={<Skeleton className="h-3 w-48 mt-0.5" />}
              suffix={<Skeleton className="h-6 w-11 rounded-full" />}
            />
            <Item
              variant="ghost" rounded="md" padding="md" size="sm" grainy
              icon={<Globe />} iconVariant="primary"
              label={t("storefrontEnabled.label")}
              description={<Skeleton className="h-3 w-48 mt-0.5" />}
              suffix={<Skeleton className="h-6 w-11 rounded-full" />}
            />
          </BaseCardContent>
        </BaseCard>
      </div>
      <WhatsappConnectCardSkeleton />
    </div>
  );
}
