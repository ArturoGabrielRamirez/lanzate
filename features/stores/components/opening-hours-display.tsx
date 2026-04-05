import { getTranslations } from "next-intl/server";

import { WEEK_DAY_KEYS } from "@/features/stores/constants";
import type { OpeningHoursDisplayProps } from "@/features/stores/types/branch-detail.types";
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

export async function OpeningHoursDisplay({ openingHours }: OpeningHoursDisplayProps) {
    const t = await getTranslations("store.branches");
    const tDetail = await getTranslations("store.branches.detail");

    if (openingHours.isOpen24Hours) {
        return (
            <span className="text-sm text-muted-foreground">{t("hours.open24Hours")}</span>
        );
    }

    if (!openingHours.schedules || openingHours.schedules.length === 0) {
        return (
            <span className="text-sm text-muted-foreground">{tDetail("noHours")}</span>
        );
    }

    const groups = groupByDays(openingHours.schedules);

    return (
        <div className="flex flex-col gap-1.5">
            {groups.map(({ days, timeSlots }, i) => {
                return (
                    <div key={i} className="flex items-center gap-2 flex-wrap">
                        <div className="flex flex-wrap gap-1">
                            {days.length > 0
                                ? days.map((day) => (
                                    <span
                                        key={day}
                                        className="rounded-full bg-muted px-2 py-0.5 text-xs font-medium text-muted-foreground"
                                    >
                                        {tDetail(`days.${day}`).slice(0, 3)}
                                    </span>
                                ))
                                : (
                                    <span className="text-xs text-muted-foreground italic">
                                        {tDetail("noHours")}
                                    </span>
                                )
                            }
                        </div>
                        <span className="text-sm tabular-nums text-foreground">
                            {timeSlots.map((s) => `${s.openTime}–${s.closeTime}`).join(" · ")}
                        </span>
                    </div>
                );
            })}
        </div>
    );
}
