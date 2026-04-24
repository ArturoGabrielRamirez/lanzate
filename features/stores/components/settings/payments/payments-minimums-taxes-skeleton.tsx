"use client";

import { HandCoins, Percent } from "lucide-react";
import { useTranslations } from "next-intl";

import {
  BaseCard,
  BaseCardContent,
  BaseCardHeader,
} from "@/features/global/components/base-card";
import { Item } from "@/features/global/components/item/item";
import { Skeleton } from "@/features/shadcn/components/ui/skeleton";

export function PaymentsMinimumsTaxesSkeleton() {
  const tMin = useTranslations("store.settings.payments.globalSettings");
  const tTax = useTranslations("store.settings.payments.taxRate");

  return (
    <BaseCard variant="default" rounded="md" grainy divided>
      <BaseCardHeader title={tMin("orderLimits.title")} description={tMin("orderLimits.description")} icon={<HandCoins />} />
      <BaseCardContent className="flex flex-col gap-3">
        <Item
          variant="ghost" rounded="md" padding="md" size="sm" grainy
          icon={<HandCoins />} iconVariant="primary"
          label={tMin("minimumOrder.label")}
          description={<Skeleton className="h-3 w-48 mt-0.5" />}
          suffix={<Skeleton className="h-6 w-11 rounded-full" />}
        />
        <Item
          variant="ghost" rounded="md" padding="md" size="sm" grainy
          icon={<Percent />} iconVariant="primary"
          label={tTax("field.label")}
          description={<Skeleton className="h-3 w-48 mt-0.5" />}
          suffix={<Skeleton className="h-6 w-11 rounded-full" />}
        />
      </BaseCardContent>
    </BaseCard>
  );
}
