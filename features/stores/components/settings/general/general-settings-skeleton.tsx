"use client";

import { Globe, Store } from "lucide-react";
import { useTranslations } from "next-intl";

import { Avatar } from "@/features/global/components/avatar/avatar";
import {
  BaseCard,
  BaseCardFooter,
  BaseCardHeader,
} from "@/features/global/components/base-card";
import { Skeleton } from "@/features/shadcn/components/ui/skeleton";

export function GeneralSettingsSkeleton() {
  const t = useTranslations("store.settings.general");

  return (
    <div className="flex flex-col gap-4">
      <BaseCard variant="default" rounded="md" grainy layout="row">
        <BaseCardHeader
          icon={
            <Avatar shape="square" size="md">
              <Store />
            </Avatar>
          }
          title={t("isEnabled.label")}
          description={t("isEnabled.description")}
        />
        <BaseCardFooter align="center">
          <Skeleton className="h-6 w-11 rounded-full" />
        </BaseCardFooter>
      </BaseCard>

      <BaseCard variant="default" rounded="md" grainy layout="row">
        <BaseCardHeader
          icon={
            <Avatar shape="square" size="md">
              <Globe />
            </Avatar>
          }
          title={t("storefrontEnabled.label")}
          description={t("storefrontEnabled.description")}
        />
        <BaseCardFooter align="center">
          <Skeleton className="h-6 w-11 rounded-full" />
        </BaseCardFooter>
      </BaseCard>
    </div>
  );
}
