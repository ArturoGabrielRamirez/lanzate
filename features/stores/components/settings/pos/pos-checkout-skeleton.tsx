"use client";

import { Clock, Percent, ShoppingCart, Truck } from "lucide-react";
import { useTranslations } from "next-intl";

import {
  BaseCard,
  BaseCardContent,
  BaseCardHeader,
} from "@/features/global/components/base-card";
import { Item } from "@/features/global/components/item/item";
import { Skeleton } from "@/features/shadcn/components/ui/skeleton";

const items = [
  { key: "defaultMode", Icon: ShoppingCart },
  { key: "defaultFulfillment", Icon: Truck },
  { key: "depositPercent", Icon: Percent },
  { key: "quoteExpiration", Icon: Clock },
] as const;

export function PosCheckoutSkeleton() {
  const t = useTranslations("store.settings.pos");

  return (
    <BaseCard variant="default" rounded="md" grainy divided>
      <BaseCardHeader title={t("checkout.title")} description={t("checkout.description")} icon={<ShoppingCart />} />
      <BaseCardContent className="flex flex-col gap-3">
        {items.map(({ key, Icon }) => (
          <Item
            key={key}
            variant="ghost" rounded="md" padding="md" size="sm" grainy
            icon={<Icon />} iconVariant="primary"
            label={t(`checkout.${key}.label`)}
            description={<Skeleton className="h-3 w-48 mt-0.5" />}
            suffix={<Skeleton className="h-8 w-28 rounded-lg" />}
          />
        ))}
      </BaseCardContent>
    </BaseCard>
  );
}
