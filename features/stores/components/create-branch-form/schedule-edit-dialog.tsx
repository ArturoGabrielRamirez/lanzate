"use client";

import { useTranslations } from "next-intl";
import { useEffect, useMemo, useState } from "react";

import { BaseSurface } from "@/features/global/components/base-surface/base-surface";
import { Button } from "@/features/global/components/button/button";
import {
    Dialog,
    DialogContent,
    DialogFooter,
    DialogHeader,
    DialogTitle,
} from "@/features/global/components/dialog/dialog";
import { WheelPicker, WheelPickerWrapper } from "@/features/shadcn/components/wheel-picker";
import { WEEK_DAY_KEYS } from "@/features/stores/constants/create-branch-form";
import type { WeekDayKey } from "@/features/stores/constants/create-branch-form";
import type {
    ScheduleEditDialogProps,
    TimeSlotGroup,
} from "@/features/stores/types/branch";
import { detectOverlaps } from "@/features/stores/utils/opening-hours.utils";

function toMinutes(time: string): number {
    const [hh, mm] = (time || "00:00").split(":");
    return parseInt(hh, 10) * 60 + parseInt(mm, 10);
}

const DAY_KEYS: WeekDayKey[] = [...WEEK_DAY_KEYS];

// Hour and minute options for the wheel pickers — same shapes that the
// deleted time-picker-field exposed (24-hour clock, 5-minute granularity).
const HOURS = Array.from({ length: 24 }, (_, i) => ({
    value: i.toString().padStart(2, "0"),
    label: i.toString().padStart(2, "0"),
}));

const MINUTES = Array.from({ length: 12 }, (_, i) => ({
    value: (i * 5).toString().padStart(2, "0"),
    label: (i * 5).toString().padStart(2, "0"),
}));

/**
 * Split an "HH:mm" string into safe parts, rounding minutes to the nearest 5.
 */
function splitTime(value: string): { hours: string; minutes: string } {
    const [rawHours, rawMinutes] = (value || "09:00").split(":");
    const hours = (rawHours || "09").padStart(2, "0");
    const minutesNum = (Math.round(parseInt(rawMinutes || "0", 10) / 5) * 5) % 60;
    const minutes = minutesNum.toString().padStart(2, "0");
    return { hours, minutes };
}

/**
 * Dialog (desktop) / bottom drawer (mobile) for editing a single schedule
 * group. Holds an isolated `draft` state — the parent list is only updated
 * when the user confirms.
 */
export function ScheduleEditDialog({
    open,
    slot,
    index,
    schedules,
    onSave,
    onClose,
}: ScheduleEditDialogProps) {
    const t = useTranslations("store.create.branch.steps.openingHours");
    const tGlobal = useTranslations("global.actions");

    const [draft, setDraft] = useState<TimeSlotGroup>(slot);
    const [isDismissed, setIsDismissed] = useState(false);

    // Re-sync draft and reset dismissed flag whenever the dialog opens.
    useEffect(() => {
        if (open) {
            setDraft(slot);
            setIsDismissed(false);
        }
        // eslint-disable-next-line react-hooks/exhaustive-deps
    }, [open]);

    const handleDayToggle = (day: WeekDayKey) => {
        setDraft((prev) => {
            const hasDay = prev.days.includes(day);
            return {
                ...prev,
                days: hasDay
                    ? prev.days.filter((d) => d !== day)
                    : [...prev.days, day],
            };
        });
    };

    const handleOpenHourChange = (v: unknown) => {
        setDraft((prev) => {
            const { minutes } = splitTime(prev.openTime);
            return { ...prev, openTime: `${v as string}:${minutes}` };
        });
    };

    const handleOpenMinuteChange = (v: unknown) => {
        setDraft((prev) => {
            const { hours } = splitTime(prev.openTime);
            return { ...prev, openTime: `${hours}:${v as string}` };
        });
    };

    const handleCloseHourChange = (v: unknown) => {
        setDraft((prev) => {
            const { minutes } = splitTime(prev.closeTime);
            return { ...prev, closeTime: `${v as string}:${minutes}` };
        });
    };

    const handleCloseMinuteChange = (v: unknown) => {
        setDraft((prev) => {
            const { hours } = splitTime(prev.closeTime);
            return { ...prev, closeTime: `${hours}:${v as string}` };
        });
    };

    const handleSave = () => {
        setIsDismissed(true);
        onSave(draft);
        onClose();
    };

    const handleCancel = () => {
        setIsDismissed(true);
        onClose();
    };

    const openParts = splitTime(draft.openTime);
    const closeParts = splitTime(draft.closeTime);
    const isTimeInvalid = draft.openTime === draft.closeTime;
    const isOvernight = toMinutes(draft.closeTime) < toMinutes(draft.openTime);

    // Build the candidate schedules array used to detect overlaps for THIS draft
    // against the rest. In "new" mode the draft is appended; in edit mode it
    // replaces the slot at `index`.
    const candidateSchedules = useMemo<TimeSlotGroup[]>(() => {
        if (index === "new") {
            return [...schedules, draft];
        }
        return schedules.map((s, i) => (i === index ? draft : s));
    }, [schedules, draft, index]);

    const draftIndex = index === "new" ? candidateSchedules.length - 1 : index;
    const draftOverlaps = useMemo(
        () =>
            detectOverlaps(candidateSchedules).filter(
                (o) => o.indexA === draftIndex || o.indexB === draftIndex
            ),
        [candidateSchedules, draftIndex]
    );

    const titleNumber = index === "new" ? schedules.length + 1 : index + 1;

    return (
        <Dialog
            responsive="drawer-mobile"
            open={open}
            onOpenChange={(isOpen) => {
                if (!isOpen) handleCancel();
            }}
        >
            <DialogContent size="md" className="flex flex-col max-h-[90vh]">
                <DialogHeader>
                    <DialogTitle>
                        {t("scheduleLabel", { n: titleNumber })}
                    </DialogTitle>
                </DialogHeader>

                <div className="flex-1 min-h-0 overflow-y-auto px-6 py-4 space-y-4">
                    {/* Day-toggle badges */}
                    <div className="flex flex-wrap gap-1.5">
                        {DAY_KEYS.map((day) => {
                            const active = draft.days.includes(day);
                            return (
                                <button
                                    key={day}
                                    type="button"
                                    onClick={() => handleDayToggle(day)}
                                    className={[
                                        "rounded-full px-2.5 py-0.5 text-xs font-medium transition-colors focus-visible:outline-none focus-visible:ring-3 focus-visible:ring-ring/50",
                                        active
                                            ? "bg-primary text-primary-foreground"
                                            : "bg-muted text-muted-foreground hover:bg-muted/80",
                                    ].join(" ")}
                                >
                                    {t(`days.${day.slice(0, 3)}`)}
                                </button>
                            );
                        })}
                    </div>

                    {/* Open time — data-vaul-no-drag prevents the Vaul mobile drawer
                        from interpreting wheel-picker swipes as a close gesture */}
                    <div className="space-y-1.5">
                        <p className="text-sm font-medium">{t("openTime")}</p>
                        <div data-vaul-no-drag>
                            <WheelPickerWrapper className="w-full">
                                <WheelPicker
                                    options={HOURS}
                                    value={openParts.hours}
                                    onValueChange={handleOpenHourChange}
                                    infinite
                                />
                                <WheelPicker
                                    options={MINUTES}
                                    value={openParts.minutes}
                                    onValueChange={handleOpenMinuteChange}
                                    infinite
                                />
                            </WheelPickerWrapper>
                        </div>
                    </div>

                    {/* Close time */}
                    <div className="space-y-1.5">
                        <p className="text-sm font-medium">{t("closeTime")}</p>
                        <div data-vaul-no-drag>
                            <WheelPickerWrapper className="w-full">
                                <WheelPicker
                                    options={HOURS}
                                    value={closeParts.hours}
                                    onValueChange={handleCloseHourChange}
                                    infinite
                                />
                                <WheelPicker
                                    options={MINUTES}
                                    value={closeParts.minutes}
                                    onValueChange={handleCloseMinuteChange}
                                    infinite
                                />
                            </WheelPickerWrapper>
                        </div>
                    </div>

                    {/* Zero-duration (open === close) is invalid */}
                    {!isDismissed && isTimeInvalid && (
                        <BaseSurface variant="destructive" padding="sm" rounded="sm">
                            <p className="text-xs font-medium text-destructive">
                                {t("invalidTime")}
                            </p>
                        </BaseSurface>
                    )}

                    {/* Overnight info — close < open means it closes next day */}
                    {!isDismissed && !isTimeInvalid && isOvernight && (
                        <BaseSurface variant="info" padding="sm" rounded="sm">
                            <p className="text-xs font-medium text-blue-600 dark:text-blue-400">
                                {t("closesNextDay", { time: draft.closeTime })}
                            </p>
                        </BaseSurface>
                    )}

                    {/* Inline overlap detail — uses project warning surface */}
                    {!isDismissed && !isTimeInvalid && draftOverlaps.length > 0 && (
                        <BaseSurface variant="warning" padding="sm" rounded="sm" className="space-y-1">
                            <p className="text-xs font-medium text-yellow-700 dark:text-yellow-400">
                                {t("overlapBadge")}
                            </p>
                            {draftOverlaps.map((o, i) => {
                                const otherIdx = o.indexA === draftIndex ? o.indexB : o.indexA;
                                const other = candidateSchedules[otherIdx];
                                const otherTime = other ? `${other.openTime}–${other.closeTime}` : "";
                                return (
                                    <p key={i} className="text-xs text-yellow-600 dark:text-yellow-500">
                                        {t("overlap", {
                                            day: t(`daysFull.${o.day.slice(0, 3)}`),
                                            otherIndex: otherIdx + 1,
                                            otherTime,
                                        })}
                                    </p>
                                );
                            })}
                        </BaseSurface>
                    )}
                </div>

                <DialogFooter>
                    <Button
                        variant="outline"
                        onClick={handleCancel}
                        type="button"
                    >
                        {tGlobal("cancel")}
                    </Button>
                    <Button
                        variant="default"
                        onClick={handleSave}
                        type="button"
                        disabled={isTimeInvalid}
                    >
                        {tGlobal("confirm")}
                    </Button>
                </DialogFooter>
            </DialogContent>
        </Dialog>
    );
}
