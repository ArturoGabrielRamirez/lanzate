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

export function GeneralSettingsSkeleton() {
  const t = useTranslations("store.settings.general");

  return (
    <div className="flex flex-col gap-4">
      <BaseCard divided rounded="md" grainy>
        <BaseCardHeader
          title="Store Access"
          description="Here you can manage your store and storefront access."
          icon={<Store />}
        />
        <BaseCardContent className="flex flex-col gap-3">
          <Item
            variant="ghost" rounded="md" padding="md" size="sm" grainy
            icon={<Store />} iconVariant="primary"
            label={t("isEnabled.label")}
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
  );
}
