"use client";

import { Bell, CalendarClock } from "lucide-react";
import { useTranslations } from "next-intl";

import { Item } from "@/features/global/components/item/item";
import { SettingsSection } from "@/features/global/components/settings-section";
import { Skeleton } from "@/features/shadcn/components/ui/skeleton";
import { ALERT_SKELETON_ITEMS } from "@/features/stores/constants/alert-settings.constants";

export function AlertSettingsSkeleton() {
    const t = useTranslations("store.settings.alerts");

    return (
        <SettingsSection tag={t("tag")} title={t("title")} description={t("description")}>
                <Item
                    variant="warning" rounded="none" padding="none" size="sm"
                    icon={<Bell />} iconVariant="warning"
                    label={t("comingSoon")}
                />
                <Item
                    variant="ghost" rounded="none" padding="none" size="sm"
                    icon={<Bell />} iconVariant="primary" iconSize="xs" iconRounded="control"
                    label={t("master.label")}
                    description={<Skeleton className="h-3 w-48 mt-0.5" />}
                    suffix={<Skeleton className="h-5 w-10" />}
                />
                {ALERT_SKELETON_ITEMS.map(({ key, icon: Icon, showsEmailField }) => (
                    <div key={key} className="flex flex-col gap-2">
                        <Item
                            variant="ghost" rounded="none" padding="none" size="sm" className="opacity-50"
                            icon={<Icon />} iconVariant="primary" iconSize="xs" iconRounded="control"
                            label={t(`${key}.title`)}
                            description={<Skeleton className="h-3 w-48 mt-0.5" />}
                            suffix={<Skeleton className="h-5 w-10" />}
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
                    variant="ghost" rounded="none" padding="none" size="sm"
                    icon={<CalendarClock />} iconVariant="primary" iconSize="xs" iconRounded="control"
                    label={t("expiryThreshold.label")}
                    description={t("expiryThreshold.description")}
                    suffix={<Skeleton className="h-9 w-24" />}
                />
        </SettingsSection>
    );
}
