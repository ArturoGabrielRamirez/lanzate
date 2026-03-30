"use client";

import { Clock, Plus, Trash2 } from "lucide-react";
import { useTranslations } from "next-intl";
import { useState } from "react";
import { useForm } from "react-hook-form";

import { useFormStepSync } from "@/features/global/multi-step-form/hooks";
import { Switch } from "@/features/shadcn/components/ui/switch";
import { useCreateBranchContext } from "@/features/stores/components/create-branch-form/create-branch-provider";
import { WEEK_DAY_KEYS } from "@/features/stores/constants/create-branch-form";
import type { WeekDayKey } from "@/features/stores/constants/create-branch-form";
import type { OpeningHours, TimeSlotGroup } from "@/features/stores/types/branch";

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
                            onToggleDay={handleToggleDay}
                            onTimeChange={handleTimeChange}
                            onRemove={handleRemoveSchedule}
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

interface ScheduleCardProps {
    slot: TimeSlotGroup;
    index: number;
    isLast: boolean;
    onToggleDay: (index: number, day: WeekDayKey) => void;
    onTimeChange: (index: number, field: "openTime" | "closeTime", value: string) => void;
    onRemove: (index: number) => void;
    // eslint-disable-next-line @typescript-eslint/no-explicit-any
    t: (key: string, values?: any) => string;
}

function ScheduleCard({ slot, index, isLast, onToggleDay, onTimeChange, onRemove, t }: ScheduleCardProps) {
    return (
        <div className="rounded-lg border p-4 space-y-4">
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
                    <input
                        type="time"
                        value={slot.openTime}
                        onChange={(e) => onTimeChange(index, "openTime", e.target.value)}
                        className="flex h-9 w-full rounded-md border border-input bg-transparent px-3 py-1 text-sm shadow-sm transition-colors focus-visible:outline-none focus-visible:ring-1 focus-visible:ring-ring"
                    />
                </div>
                <div className="flex flex-col gap-1 flex-1">
                    <label className="text-xs text-muted-foreground">{t("closeTime")}</label>
                    <input
                        type="time"
                        value={slot.closeTime}
                        onChange={(e) => onTimeChange(index, "closeTime", e.target.value)}
                        className="flex h-9 w-full rounded-md border border-input bg-transparent px-3 py-1 text-sm shadow-sm transition-colors focus-visible:outline-none focus-visible:ring-1 focus-visible:ring-ring"
                    />
                </div>

                <button
                    type="button"
                    onClick={() => onRemove(index)}
                    disabled={isLast}
                    aria-label={t("deleteSchedule")}
                    className="mt-5 flex items-center gap-1 text-xs text-destructive hover:text-destructive/80 transition-colors disabled:opacity-40 disabled:pointer-events-none"
                >
                    <Trash2 className="size-4" />
                </button>
            </div>
        </div>
    );
}
