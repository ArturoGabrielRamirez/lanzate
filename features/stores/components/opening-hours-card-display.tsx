"use client";

import { useTranslations } from "next-intl";

import type { WeekDayKey } from "@/features/stores/constants/create-branch-form";
import type { OpeningHours } from "@/features/stores/types/branch";
import type { OpeningHoursCardDisplayProps } from "@/features/stores/types/branch-detail.types";
import { groupByDays, groupConsecutiveDays } from "@/features/stores/utils";

export function OpeningHoursCardDisplay({ openingHours: raw, variant = "compact" }: OpeningHoursCardDisplayProps) {


    const t = useTranslations("store.branches");
    const tDays = useTranslations("store.branches.detail.days");

    if (!raw || typeof raw !== "object" || Array.isArray(raw)) {
        return <span className="text-xs text-muted-foreground">{t("hours.noSchedule")}</span>;
    }

    const hours = raw as unknown as OpeningHours;

    if (hours.isOpen24Hours) {
        return <span className="text-xs text-muted-foreground">{t("hours.open24Hours")}</span>;
    }

    if (!hours.schedules || hours.schedules.length === 0) {
        return <span className="text-xs text-muted-foreground">{t("hours.noSchedule")}</span>;
    }

    const dayLabel = (day: WeekDayKey) => tDays(day).slice(0, 3);
    const dayRangesLabel = (days: WeekDayKey[]) =>
        groupConsecutiveDays(days)
            .map((range) => {
                const firstDay = range[0];
                const lastDay = range[range.length - 1];
                return firstDay === lastDay
                    ? dayLabel(firstDay)
                    : `${dayLabel(firstDay)}-${dayLabel(lastDay)}`;
            })
            .join(", ");
    const groups = groupByDays(hours.schedules);

    if (variant === "pills") {
        return (
            <div className="flex flex-col gap-1.5">
                {groups.map(({ days, timeSlots }, i) => (
                    <div key={i} className="flex items-center gap-2 flex-wrap">
                        <div className="flex flex-wrap gap-1">
                            {days.map((day) => (
                                <span
                                    key={day}
                                    className="rounded-full bg-muted px-2 py-0.5 text-xs font-medium text-muted-foreground"
                                >
                                    {dayLabel(day)}
                                </span>
                            ))}
                        </div>
                        <span className="text-xs tabular-nums text-foreground">
                            {timeSlots.map((s) => `${s.openTime}–${s.closeTime}`).join(" · ")}
                        </span>
                    </div>
                ))}
            </div>
        );
    }

    return (
        <div className="flex flex-col gap-0.5">
            {groups.map(({ days, timeSlots }, i) => (
                <span key={i} className="text-xs text-muted-foreground tabular-nums">
                    {dayRangesLabel(days)}{" "}
                    {timeSlots.map((s) => `${s.openTime}–${s.closeTime}`).join(" · ")}
                </span>
            ))}
        </div>
    );
}
