"use client";

import { Package, Tag, Ticket, User, Users } from "lucide-react";
import { useTranslations } from "next-intl";

import {
  BaseCard,
  BaseCardContent,
  BaseCardHeader,
} from "@/features/global/components/base-card";
import { Item } from "@/features/global/components/item/item";
import { Skeleton } from "@/features/shadcn/components/ui/skeleton";

export function PosPermissionsSkeleton() {
  const t = useTranslations("store.settings.pos");

  return (
    <BaseCard variant="default" rounded="md" grainy divided>
      <BaseCardHeader title={t("permissions.title")} description={t("permissions.description")} icon={<User />} />
      <BaseCardContent className="flex flex-col gap-3">
        <Item
          variant="ghost" rounded="md" padding="md" size="sm" grainy
          icon={<Users />} iconVariant="primary"
          label={t("permissions.customerRequirement.label")}
          description={<Skeleton className="h-3 w-48 mt-0.5" />}
          suffix={<Skeleton className="h-8 w-28 rounded-lg" />}
        />
        <Item
          className="opacity-50"
          variant="ghost" rounded="md" padding="md" size="sm" grainy
          icon={<Tag />} iconVariant="primary"
          label={t("permissions.priceOverride.label")}
          description={<Skeleton className="h-3 w-36 mt-0.5" />}
          suffix={<Skeleton className="h-6 w-11 rounded-full" />}
        />
        <Item
          className="opacity-50"
          variant="ghost" rounded="md" padding="md" size="sm" grainy
          icon={<Package />} iconVariant="primary"
          label={t("permissions.customProducts.label")}
          description={<Skeleton className="h-3 w-36 mt-0.5" />}
          suffix={<Skeleton className="h-6 w-11 rounded-full" />}
        />
        <Item
          className="opacity-50"
          variant="ghost" rounded="md" padding="md" size="sm" grainy
          icon={<Ticket />} iconVariant="primary"
          label={t("permissions.cashierDiscounts.label")}
          description={<Skeleton className="h-3 w-36 mt-0.5" />}
          suffix={<Skeleton className="h-6 w-11 rounded-full" />}
        />
      </BaseCardContent>
    </BaseCard>
  );
}
