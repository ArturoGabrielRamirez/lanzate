"use client";

import { Clock, Copy, Plus, Trash2 } from "lucide-react";
import { useTranslations } from "next-intl";
import { useState } from "react";
import { useForm } from "react-hook-form";

import { useFormStepSync } from "@/features/global/multi-step-form/hooks";
import { Button } from "@/features/shadcn/components/ui/button";
import { Popover, PopoverContent, PopoverTrigger } from "@/features/shadcn/components/ui/popover";
import { Switch } from "@/features/shadcn/components/ui/switch";
import { useCreateBranchContext } from "@/features/stores/components/create-branch-form/create-branch-provider";
import { TimePickerField } from "@/features/stores/components/create-branch-form/time-picker-field";
import { WEEK_DAY_KEYS } from "@/features/stores/constants/create-branch-form";
import type { WeekDayKey } from "@/features/stores/constants/create-branch-form";
import type { CopyScheduleButtonProps, OpeningHours, OverlapError, ScheduleCardProps } from "@/features/stores/types/branch";
import { detectOverlaps } from "@/features/stores/utils/opening-hours.utils";

const DAY_KEYS: WeekDayKey[] = [...WEEK_DAY_KEYS];

/**
 * OpeningHoursStep - Step 5 of branch creation/editing
 *
 * Lets users configure a 24h toggle or one-or-more time slot groups,
 * each covering a set of days with shared open/close times.
 */
export function OpeningHoursStep() {
    const t = useTranslations("store.create.branch.steps.openingHours");
    const { values, setValues, setStepValid } = useCreateBranchContext();

    const [openingHours, setOpeningHours] = useState<OpeningHours>(
        values.openingHours
    );
    const [overlaps, setOverlaps] = useState<OverlapError[]>([]);

    // Minimal form just to satisfy useFormStepSync typing — this step is always valid
    const { control } = useForm({ defaultValues: {} });

    useFormStepSync(
        control,
        true,
        5,
        () => { /* no-op: values synced via setOpeningHoursState */ },
        setStepValid
    );

    const setOpeningHoursState = (next: OpeningHours) => {
        setOpeningHours(next);
        setValues({ openingHours: next });
        setOverlaps(detectOverlaps(next.schedules));
    };

    const handleToggle24Hours = (checked: boolean) => {
        setOpeningHoursState({ ...openingHours, isOpen24Hours: checked });
    };

    const handleAddSchedule = () => {
        const next: OpeningHours = {
            ...openingHours,
            schedules: [
                ...openingHours.schedules,
                { days: [], openTime: "09:00", closeTime: "18:00" },
            ],
        };
        setOpeningHoursState(next);
    };

    const handleRemoveSchedule = (index: number) => {
        const next: OpeningHours = {
            ...openingHours,
            schedules: openingHours.schedules.filter((_, i) => i !== index),
        };
        setOpeningHoursState(next);
    };

    const handleToggleDay = (scheduleIndex: number, day: WeekDayKey) => {
        const updated = openingHours.schedules.map((slot, i) => {
            if (i !== scheduleIndex) return slot;
            const hasDday = slot.days.includes(day);
            return {
                ...slot,
                days: hasDday
                    ? slot.days.filter((d) => d !== day)
                    : [...slot.days, day],
            };
        });
        setOpeningHoursState({ ...openingHours, schedules: updated });
    };

    const handleTimeChange = (
        scheduleIndex: number,
        field: "openTime" | "closeTime",
        value: string
    ) => {
        const updated = openingHours.schedules.map((slot, i) =>
            i === scheduleIndex ? { ...slot, [field]: value } : slot
        );
        setOpeningHoursState({ ...openingHours, schedules: updated });
    };

    const handleCopySchedule = (sourceIndex: number, targetIndex: number) => {
        const source = openingHours.schedules[sourceIndex];
        const updated = openingHours.schedules.map((slot, i) =>
            i === targetIndex
                ? { ...slot, openTime: source.openTime, closeTime: source.closeTime }
                : slot
        );
        setOpeningHoursState({ ...openingHours, schedules: updated });
    };

    return (
        <div className="space-y-6">
            <div className="space-y-2">
                <h2 className="text-xl font-semibold">{t("title")}</h2>
                <p className="text-sm text-muted-foreground">{t("description")}</p>
            </div>

            {/* 24h toggle */}
            <div className="flex items-center justify-between rounded-lg border p-4">
                <div className="space-y-0.5">
                    <div className="flex items-center gap-2">
                        <Clock className="size-4 text-muted-foreground" />
                        <span className="text-sm font-medium">{t("open24Hours")}</span>
                    </div>
                    <p className="text-xs text-muted-foreground pl-6">{t("open24HoursHelper")}</p>
                </div>
                <Switch
                    checked={openingHours.isOpen24Hours}
                    onCheckedChange={handleToggle24Hours}
                />
            </div>

            {/* Schedule section — hidden when 24h is on */}
            {!openingHours.isOpen24Hours && (
                <div className="space-y-4">
                    {openingHours.schedules.length === 0 && (
                        <p className="text-sm text-muted-foreground text-center py-4">
                            {t("noSchedule")}
                        </p>
                    )}

                    {openingHours.schedules.map((slot, index) => (
                        <ScheduleCard
                            key={index}
                            slot={slot}
                            index={index}
                            isLast={openingHours.schedules.length === 1}
                            schedules={openingHours.schedules}
                            onToggleDay={handleToggleDay}
                            onTimeChange={handleTimeChange}
                            onRemove={handleRemoveSchedule}
                            onCopyTo={handleCopySchedule}
                            overlaps={overlaps.filter(o => o.indexA === index || o.indexB === index)}
                            t={t}
                        />
                    ))}

                    <button
                        type="button"
                        onClick={handleAddSchedule}
                        className="flex items-center gap-2 text-sm font-medium text-primary hover:text-primary/80 transition-colors"
                    >
                        <Plus className="size-4" />
                        {t("addSchedule")}
                    </button>
                </div>
            )}
        </div>
    );
}

function CopyScheduleButton({ sourceIndex, schedules, onCopy }: CopyScheduleButtonProps) {
    const [isOpen, setIsOpen] = useState(false);
    const t = useTranslations("store.create.branch.steps.openingHours");

    const source = schedules[sourceIndex];
    const targets = schedules
        .map((s, i) => ({ slot: s, index: i }))
        .filter(({ index }) => index !== sourceIndex);

    const isDisabled = schedules.length <= 1;

    return (
        <Popover open={isOpen} onOpenChange={setIsOpen}>
            <PopoverTrigger asChild>
                <Button
                    type="button"
                    variant="ghost"
                    size="icon"
                    disabled={isDisabled}
                    className="size-7 text-muted-foreground hover:text-foreground"
                    aria-label={t("copySchedule")}
                    title={t("copySchedule")}
                >
                    <Copy className="size-4" />
                </Button>
            </PopoverTrigger>
            <PopoverContent className="w-56 p-2">
                <p className="text-xs font-medium text-muted-foreground mb-1.5 px-1">
                    {t("copyTo", { time: `${source.openTime} – ${source.closeTime}` })}
                </p>
                <div className="flex flex-col gap-0.5">
                    {targets.map(({ slot, index }) => {
                        const dayLabels = slot.days.length > 0
                            ? slot.days.map((d) => t(`days.${d.slice(0, 3)}`)).join(", ")
                            : t("noDays");
                        return (
                            <button
                                key={index}
                                type="button"
                                onClick={() => {
                                    onCopy(index);
                                    setIsOpen(false);
                                }}
                                className="flex w-full flex-col rounded-sm px-2 py-1.5 hover:bg-accent text-left"
                            >
                                <span className="text-sm font-medium">{t("scheduleLabel", { n: index + 1 })}</span>
                                <span className="text-xs text-muted-foreground">{dayLabels} · {slot.openTime} – {slot.closeTime}</span>
                            </button>
                        );
                    })}
                </div>
            </PopoverContent>
        </Popover>
    );
}

function ScheduleCard({ slot, index, isLast, schedules, onToggleDay, onTimeChange, onRemove, onCopyTo, overlaps = [], t }: ScheduleCardProps) {
    return (
        <div className="rounded-lg border p-4 space-y-4">
            {/* Card header: label + actions */}
            <div className="flex items-center justify-between">
                <div className="flex items-center gap-2">
                    <span className="text-sm font-semibold">{t("scheduleLabel", { n: index + 1 })}</span>
                    <span className="text-xs text-muted-foreground">{slot.openTime} – {slot.closeTime}</span>
                </div>
                <div className="flex items-center gap-1">
                    <CopyScheduleButton
                        sourceIndex={index}
                        schedules={schedules}
                        onCopy={(targetIndex) => onCopyTo(index, targetIndex)}
                    />
                    <button
                        type="button"
                        onClick={() => onRemove(index)}
                        disabled={isLast}
                        aria-label={t("deleteSchedule")}
                        className="flex items-center gap-1 text-xs text-destructive hover:text-destructive/80 transition-colors disabled:opacity-40 disabled:pointer-events-none p-1"
                    >
                        <Trash2 className="size-4" />
                    </button>
                </div>
            </div>

            {/* Day badges */}
            <div className="flex flex-wrap gap-1.5">
                {DAY_KEYS.map((day) => {
                    const active = slot.days.includes(day);
                    return (
                        <button
                            key={day}
                            type="button"
                            onClick={() => onToggleDay(index, day)}
                            className={[
                                "rounded-full px-2.5 py-0.5 text-xs font-medium transition-colors",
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

            {/* Time inputs */}
            <div className="flex items-center gap-3">
                <div className="flex flex-col gap-1 flex-1">
                    <label className="text-xs text-muted-foreground">{t("openTime")}</label>
                    <TimePickerField
                        value={slot.openTime}
                        onChange={(v) => onTimeChange(index, "openTime", v)}
                    />
                </div>
                <div className="flex flex-col gap-1 flex-1">
                    <label className="text-xs text-muted-foreground">{t("closeTime")}</label>
                    <TimePickerField
                        value={slot.closeTime}
                        onChange={(v) => onTimeChange(index, "closeTime", v)}
                    />
                </div>

            </div>

            {/* Overlap error messages */}
            {overlaps.map((o, i) => (
                <p key={i} className="text-xs text-destructive">
                    {t("overlap", {
                        day: o.day,
                        otherIndex: o.indexA === index ? o.indexB + 1 : o.indexA + 1,
                    })}
                </p>
            ))}
        </div>
    );
}
