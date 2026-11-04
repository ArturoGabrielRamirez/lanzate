"use client";

import { Bell, CalendarClock } from "lucide-react";
import { useTranslations } from "next-intl";

import {
    BaseCard,
    BaseCardContent,
    BaseCardHeader,
} from "@/features/global/components/base-card";
import { Item } from "@/features/global/components/item/item";
import { Skeleton } from "@/features/shadcn/components/ui/skeleton";
import { ALERT_SKELETON_ITEMS } from "@/features/stores/constants/alert-settings.constants";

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
                {ALERT_SKELETON_ITEMS.map(({ key, icon: Icon, showsEmailField }) => (
                    <div key={key} className="flex flex-col gap-2">
                        <Item
                            variant="ghost" rounded="md" padding="md" size="sm" grainy className="opacity-50"
                            icon={<Icon />} iconVariant="primary"
                            label={t(`${key}.title`)}
                            description={<Skeleton className="h-3 w-48 mt-0.5" />}
                            suffix={<Skeleton className="h-6 w-11 rounded-full" />}
                        />
                        {showsEmailField && (
                            <div className="flex items-center justify-between gap-4 px-3 pb-1">
                                <Skeleton className="h-4 w-24" />
                                <Skeleton className="h-9 w-52" />
                            </div>
                        )}
                    </div>
                ))}
                <Item
                    variant="ghost" rounded="md" padding="md" size="sm" grainy
                    icon={<CalendarClock />} iconVariant="primary"
                    label={t("expiryThreshold.label")}
                    description={t("expiryThreshold.description")}
                    suffix={<Skeleton className="h-9 w-24" />}
                />
            </BaseCardContent>
        </BaseCard>
    );
}
