import { getTranslations } from "next-intl/server";

import type { OpeningHoursDisplayProps } from "@/features/stores/types/branch-detail.types";
import { groupByDays } from "@/features/stores/utils";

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
