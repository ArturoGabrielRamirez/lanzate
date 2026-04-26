"use client";

import { DollarSign, FileText, Hash, MonitorSmartphone } from "lucide-react";
import { useTranslations } from "next-intl";

import {
  BaseCard,
  BaseCardContent,
  BaseCardHeader,
} from "@/features/global/components/base-card";
import { Item } from "@/features/global/components/item/item";
import { Skeleton } from "@/features/shadcn/components/ui/skeleton";

export function PosDisplaySkeleton() {
  const t = useTranslations("store.settings.pos");

  return (
    <BaseCard variant="default" rounded="md" grainy divided>
      <BaseCardHeader title={t("display.title")} description={t("display.description")} icon={<MonitorSmartphone />} />
      <BaseCardContent className="flex flex-col gap-3">
        <Item
          variant="ghost" rounded="md" padding="md" size="sm" grainy
          icon={<DollarSign />} iconVariant="primary"
          label={t("display.showCost.label")}
          description={<Skeleton className="h-3 w-48 mt-0.5" />}
          suffix={<Skeleton className="h-6 w-11 rounded-full" />}
        />
        <Item
          variant="ghost" rounded="md" padding="md" size="sm" grainy
          icon={<Hash />} iconVariant="primary"
          label={t("display.roundTotals.label")}
          description={<Skeleton className="h-3 w-48 mt-0.5" />}
          suffix={<Skeleton className="h-6 w-11 rounded-full" />}
        />
        <Item
          variant="ghost" rounded="md" padding="md" size="sm" grainy
          icon={<FileText />} iconVariant="primary"
          label={t("display.orderNotes.label")}
          description={<Skeleton className="h-3 w-48 mt-0.5" />}
          suffix={<Skeleton className="h-8 w-28 rounded-lg" />}
        />
      </BaseCardContent>
    </BaseCard>
  );
}
