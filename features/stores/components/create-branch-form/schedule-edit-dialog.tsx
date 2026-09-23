"use client";

import { AlertTriangle, ArrowLeft } from "lucide-react";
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
import { cn } from "@/features/shadcn/utils/cn";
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

    // Days that are flagged in at least one overlap — used to highlight day pills.
    const conflictDays = useMemo(
        () => new Set(draftOverlaps.map((o) => o.day)),
        [draftOverlaps]
    );

    // Which time picker(s) are responsible for the conflict:
    // - Cross-day overnight conflicts (o.day not in draft.days) → close time bleeds too far.
    // - Same-day: check whether draft's open/close falls inside the other schedule's window.
    // - Draft fully contains the other → both pickers highlighted.
    const { openConflict, closeConflict } = useMemo(() => {
        if (draftOverlaps.length === 0 || isDismissed) return { openConflict: false, closeConflict: false };

        let open = false;
        let close = false;
        const seen = new Set<number>();

        const draftOpenMin = toMinutes(draft.openTime);
        const draftCloseRaw = toMinutes(draft.closeTime);
        const draftIsOvernight = draftCloseRaw < draftOpenMin && draftCloseRaw > 0;
        const draftCloseEff = draftIsOvernight ? draftCloseRaw + 1440 : draftCloseRaw;

        for (const o of draftOverlaps) {
            const otherIdx = o.indexA === draftIndex ? o.indexB : o.indexA;
            if (seen.has(otherIdx)) continue;
            seen.add(otherIdx);

            const other = candidateSchedules[otherIdx];
            if (!other) continue;

            if (!draft.days.includes(o.day)) {
                // Conflict is on the overnight "next-day" bleed → close time is the culprit.
                close = true;
                continue;
            }

            const otherOpenMin = toMinutes(other.openTime);
            const otherCloseRaw = toMinutes(other.closeTime);
            const otherIsOvernight = otherCloseRaw < otherOpenMin && otherCloseRaw > 0;
            const otherCloseEff = otherIsOvernight ? otherCloseRaw + 1440 : otherCloseRaw;

            const draftOpenInOther = draftOpenMin >= otherOpenMin && draftOpenMin < otherCloseEff;
            const draftCloseInOther = draftCloseEff > otherOpenMin && draftCloseEff <= otherCloseEff;

            if (draftOpenInOther) open = true;
            if (draftCloseInOther) close = true;
            // Draft fully wraps the other schedule → both pickers contribute.
            if (!draftOpenInOther && !draftCloseInOther) { open = true; close = true; }
        }

        return { openConflict: open, closeConflict: close };
    }, [draftOverlaps, isDismissed, draftIndex, candidateSchedules, draft.openTime, draft.closeTime, draft.days]);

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
                            const inConflict = !isDismissed && active && conflictDays.has(day);
                            return (
                                <button
                                    key={day}
                                    type="button"
                                    onClick={() => handleDayToggle(day)}
                                    className={cn(
                                        "relative rounded-full px-2.5 py-0.5 text-xs font-medium transition-colors focus-visible:outline-none focus-visible:ring-3 focus-visible:ring-ring/50",
                                        inConflict
                                            ? "bg-yellow-500/20 text-yellow-700 dark:text-yellow-400 ring-1 ring-inset ring-yellow-500/50"
                                            : active
                                            ? "bg-primary text-primary-foreground"
                                            : "bg-muted text-muted-foreground hover:bg-muted/80"
                                    )}
                                >
                                    {t(`days.${day.slice(0, 3)}`)}
                                    {inConflict && (
                                        <span className="absolute -right-0.5 -top-0.5 flex h-2 w-2">
                                            <span className="absolute inline-flex h-full w-full animate-ping rounded-full bg-yellow-500 opacity-75" />
                                            <span className="relative inline-flex h-2 w-2 rounded-full bg-yellow-500" />
                                        </span>
                                    )}
                                </button>
                            );
                        })}
                    </div>

                    {/* Conflict hint — shown between days and time pickers so the user
                        reads it in context right after selecting the conflicting days */}
                    {!isDismissed && draftOverlaps.length > 0 && (
                        <BaseSurface variant="warning" padding="sm" rounded="sm" className="space-y-1">
                            <p className="flex items-center gap-1.5 text-xs font-medium text-yellow-700 dark:text-yellow-400">
                                <AlertTriangle className="size-3.5 shrink-0" />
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

                    {/* Open time — data-vaul-no-drag prevents the Vaul mobile drawer
                        from interpreting wheel-picker swipes as a close gesture */}
                    <div className="space-y-1.5">
                        <p className={cn(
                            "flex items-center gap-1.5 text-sm font-medium",
                            openConflict && "text-yellow-700 dark:text-yellow-400"
                        )}>
                            {t("openTime")}
                            {openConflict && (
                                <span className="relative flex h-2 w-2">
                                    <span className="absolute inline-flex h-full w-full animate-ping rounded-full bg-yellow-500 opacity-75" />
                                    <span className="relative inline-flex h-2 w-2 rounded-full bg-yellow-500" />
                                </span>
                            )}
                        </p>
                        <div data-vaul-no-drag className={cn(openConflict && "rounded-lg ring-1 ring-yellow-500/40")}>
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
                        <p className={cn(
                            "flex items-center gap-1.5 text-sm font-medium",
                            closeConflict && "text-yellow-700 dark:text-yellow-400"
                        )}>
                            {t("closeTime")}
                            {closeConflict && (
                                <span className="relative flex h-2 w-2">
                                    <span className="absolute inline-flex h-full w-full animate-ping rounded-full bg-yellow-500 opacity-75" />
                                    <span className="relative inline-flex h-2 w-2 rounded-full bg-yellow-500" />
                                </span>
                            )}
                        </p>
                        <div data-vaul-no-drag className={cn(closeConflict && "rounded-lg ring-1 ring-yellow-500/40")}>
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

                </div>

                <DialogFooter>
                    <Button
                        variant="destructive"
                        onClick={handleCancel}
                        type="button"
                        startIcon={<ArrowLeft className="size-4" />}
                    >
                        {tGlobal("cancel")}
                    </Button>
                    <Button
                        variant="default"
                        onClick={handleSave}
                        type="button"
                        disabled={isTimeInvalid || draftOverlaps.length > 0}
                    >
                        {tGlobal("confirm")}
                    </Button>
                </DialogFooter>
            </DialogContent>
        </Dialog>
    );
}
