"use client";

import { useTranslations } from "next-intl";

import { WEEK_DAY_KEYS } from "@/features/stores/constants";
import type { OpeningHoursCardDisplayProps } from "@/features/stores/types/branch-detail.types";
import type { OpeningHours } from "@/features/stores/types/branch";
import type { WeekDayKey } from "@/features/stores/constants/create-branch-form";

/** Group schedules that share the exact same set of days into one row. */
function groupByDays(schedules: OpeningHours["schedules"]) {
    const groups: { days: WeekDayKey[]; timeSlots: { openTime: string; closeTime: string }[] }[] = [];
    const seen = new Map<string, number>();

    for (const slot of schedules) {
        const sortedDays = [...slot.days].sort(
            (a, b) => WEEK_DAY_KEYS.indexOf(a) - WEEK_DAY_KEYS.indexOf(b)
        ) as WeekDayKey[];
        const key = sortedDays.join(",");

        const idx = seen.get(key);
        if (idx !== undefined) {
            groups[idx].timeSlots.push({ openTime: slot.openTime, closeTime: slot.closeTime });
        } else {
            seen.set(key, groups.length);
            groups.push({ days: sortedDays, timeSlots: [{ openTime: slot.openTime, closeTime: slot.closeTime }] });
        }
    }

    return groups;
}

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
                    {days.map(dayLabel).join(" ")}{" "}
                    {timeSlots.map((s) => `${s.openTime}–${s.closeTime}`).join(" · ")}
                </span>
            ))}
        </div>
    );
}
