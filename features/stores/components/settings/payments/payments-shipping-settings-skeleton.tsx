"use client";

import { Package, Truck } from "lucide-react";
import { useTranslations } from "next-intl";

import {
  BaseCard,
  BaseCardContent,
  BaseCardHeader,
} from "@/features/global/components/base-card";
import { Item } from "@/features/global/components/item/item";
import { Skeleton } from "@/features/shadcn/components/ui/skeleton";

const items = [
  { key: "shippingFlat", Icon: Truck },
  { key: "shippingFreeAbove", Icon: Package },
] as const;

export function PaymentsShippingSettingsSkeleton() {
  const t = useTranslations("store.settings.payments.globalSettings");

  return (
    <BaseCard variant="default" rounded="md" grainy divided>
      <BaseCardHeader title={t("shipping.title")} description={t("shipping.description")} icon={<Truck />} />
      <BaseCardContent className="flex flex-col gap-3">
        {items.map(({ key, Icon }) => (
          <Item
            key={key}
            variant="ghost" rounded="md" padding="md" size="sm" grainy
            icon={<Icon />} iconVariant="primary"
            label={t(`${key}.label`)}
            description={<Skeleton className="h-3 w-48 mt-0.5" />}
            suffix={<Skeleton className="h-6 w-11 rounded-full" />}
          />
        ))}
      </BaseCardContent>
    </BaseCard>
  );
}
