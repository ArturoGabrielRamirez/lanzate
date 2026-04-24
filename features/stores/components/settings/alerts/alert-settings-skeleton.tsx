"use client";

import { Bell, BellOff, Package, ShoppingCart, TrendingDown, X } from "lucide-react";
import { useTranslations } from "next-intl";

import {
    BaseCard,
    BaseCardContent,
    BaseCardHeader,
} from "@/features/global/components/base-card";
import { Item } from "@/features/global/components/item/item";
import { Skeleton } from "@/features/shadcn/components/ui/skeleton";

const alertItems = [
    { key: "newOrder", Icon: ShoppingCart },
    { key: "orderCancelled", Icon: X },
    { key: "lowStock", Icon: TrendingDown },
    { key: "dailySummary", Icon: Package },
    { key: "weeklyReport", Icon: Bell },
] as const;

export function AlertSettingsSkeleton() {
    const t = useTranslations("store.settings.alerts");

    return (
        <BaseCard variant="default" rounded="md" grainy divided>
            <BaseCardHeader title={t("title")} description={t("description")} icon={<Bell />} />
            <BaseCardContent className="flex flex-col gap-3">
                <Item
                    variant="warning" rounded="md" padding="md" size="sm" grainy
                    icon={<Bell />} iconVariant="warning"
                    label={t("comingSoon")}
                />
                <Item
                    variant="ghost" rounded="md" padding="md" size="sm" grainy
                    icon={<Bell />} iconVariant="primary"
                    label={t("master.label")}
                    description={<Skeleton className="h-3 w-48 mt-0.5" />}
                    suffix={<Skeleton className="h-6 w-11 rounded-full" />}
                />
                {alertItems.map(({ key, Icon }) => (
                    <Item
                        key={key}
                        variant="ghost" rounded="md" padding="md" size="sm" grainy
                        icon={<Icon />} iconVariant="primary"
                        label={t(`${key}.title`)}
                        description={<Skeleton className="h-3 w-48 mt-0.5" />}
                        suffix={<Skeleton className="h-6 w-11 rounded-full" />}
                    />
                ))}
            </BaseCardContent>
        </BaseCard>
    );
}
