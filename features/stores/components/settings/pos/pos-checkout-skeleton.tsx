"use client";

import { Percent, ShoppingCart, Truck } from "lucide-react";
import { useTranslations } from "next-intl";

import { Item } from "@/features/global/components/item/item";
import { SettingsSection } from "@/features/global/components/settings-section";
import { Skeleton } from "@/features/shadcn/components/ui/skeleton";

const items = [
  { key: "defaultMode", Icon: ShoppingCart },
  { key: "defaultFulfillment", Icon: Truck },
  { key: "depositPercent", Icon: Percent },
] as const;

export function PosCheckoutSkeleton() {
  const t = useTranslations("store.settings.pos");

  return (
    <SettingsSection tag={t("checkout.tag")} title={t("checkout.title")} description={t("checkout.description")}>
        {items.map(({ key, Icon }) => (
          <Item
            key={key}
            variant="ghost" rounded="none" padding="none" size="sm"
            icon={<Icon />} iconVariant="primary" iconSize="xs" iconRounded="control"
            label={t(`checkout.${key}.label`)}
            description={<Skeleton className="h-3 w-48 mt-0.5" />}
            suffix={<Skeleton className="h-9 w-44" />}
          />
        ))}
    </SettingsSection>
  );
}
