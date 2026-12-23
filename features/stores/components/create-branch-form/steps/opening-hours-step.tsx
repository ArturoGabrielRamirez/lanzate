"use client";

import { Clock, Plus } from "lucide-react";
import { useTranslations } from "next-intl";
import { useState } from "react";
import { useForm } from "react-hook-form";

import { Button } from "@/features/global/components/button/button";
import { SwitchField } from '@/features/global/components/form';
import { Text } from "@/features/global/components/typography/text/text";
import { useFormStepSync } from "@/features/global/multi-step-form/hooks";
import { useCreateBranchContext } from "@/features/stores/components/create-branch-form/create-branch-provider";
import { ScheduleCard } from "@/features/stores/components/create-branch-form/schedule-card";
import { ScheduleEditDialog } from "@/features/stores/components/create-branch-form/schedule-edit-dialog";
import type { OpeningHours, OverlapError, TimeSlotGroup } from "@/features/stores/types/branch";
import { detectOverlaps } from "@/features/stores/utils/opening-hours.utils";

/**
 * OpeningHoursStep - Step 5 of branch creation/editing
 *
 * Lets users configure a 24h toggle or one-or-more time slot groups,
 * each covering a set of days with shared open/close times. Each schedule
 * is rendered as a compact card; editing happens inside a Dialog
 * (drawer on mobile) for both create and edit flows.
 */
export function OpeningHoursStep() {
    const t = useTranslations("store.create.branch.steps.openingHours");
    const { values, setValues, setStepValid } = useCreateBranchContext();

    const [openingHours, setOpeningHours] = useState<OpeningHours>(
        values.openingHours
    );
    const [overlaps, setOverlaps] = useState<OverlapError[]>([]);
    const [editingIndex, setEditingIndex] = useState<number | null | "new">(null);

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
        setEditingIndex("new");
    };

    const handleEditSchedule = (index: number) => {
        setEditingIndex(index);
    };

    const handleRemoveSchedule = (index: number) => {
        const next: OpeningHours = {
            ...openingHours,
            schedules: openingHours.schedules.filter((_, i) => i !== index),
        };
        setOpeningHoursState(next);
    };

    const handleSave = (draft: TimeSlotGroup) => {
        if (editingIndex === "new") {
            const next: OpeningHours = {
                ...openingHours,
                schedules: [...openingHours.schedules, draft],
            };
            setOpeningHoursState(next);
            return;
        }
        if (typeof editingIndex === "number") {
            const next: OpeningHours = {
                ...openingHours,
                schedules: openingHours.schedules.map((slot, i) =>
                    i === editingIndex ? draft : slot
                ),
            };
            setOpeningHoursState(next);
        }
    };

    const handleClose = () => {
        setEditingIndex(null);
    };

    const dialogSlot: TimeSlotGroup =
        editingIndex === "new"
            ? { days: [], openTime: "09:00", closeTime: "18:00" }
            : typeof editingIndex === "number"
                ? openingHours.schedules[editingIndex]
                : { days: [], openTime: "09:00", closeTime: "18:00" };

    return (
        <div className="space-y-6">
            {/* 24h toggle */}
            <div className="flex items-center justify-between rounded-lg border p-4">
                <div className="space-y-0.5">
                    <div className="flex items-center gap-2">
                        <Clock className="size-4 text-muted-foreground" />
                        <span className="text-sm font-medium">{t("open24Hours")}</span>
                    </div>
                    <Text size="caption" className="pl-6">{t("open24HoursHelper")}</Text>
                </div>
                <SwitchField
                    hideLabel
                    label={t("open24Hours")}
                    checked={openingHours.isOpen24Hours}
                    onCheckedChange={handleToggle24Hours}
                />
            </div>

            {/* Schedule section — hidden when 24h is on */}
            {!openingHours.isOpen24Hours && (
                <div className="space-y-3">
                    {openingHours.schedules.length === 0 && (
                        <Text size="xs" align="center" className="py-4">
                            {t("noSchedule")}
                        </Text>
                    )}

                    <div className={openingHours.schedules.length >= 2 ? "grid grid-cols-1 md:grid-cols-2 gap-3" : "space-y-3"}>
                        {openingHours.schedules.map((slot, index) => (
                            <ScheduleCard
                                key={index}
                                slot={slot}
                                index={index}
                                isLast={openingHours.schedules.length === 1}
                                schedules={openingHours.schedules}
                                onEdit={handleEditSchedule}
                                onRemove={handleRemoveSchedule}
                                overlaps={overlaps.filter(
                                    (o) => o.indexA === index || o.indexB === index
                                )}
                            />
                        ))}
                    </div>

                    <Button
                        type="button"
                        variant="ghost"
                        size="sm"
                        onClick={handleAddSchedule}
                        className="gap-1.5 text-primary hover:text-primary hover:bg-primary/8 px-2"
                    >
                        <Plus className="size-4" />
                        {t("addSchedule")}
                    </Button>
                </div>
            )}

            <ScheduleEditDialog
                open={editingIndex !== null}
                slot={dialogSlot}
                index={editingIndex ?? "new"}
                schedules={openingHours.schedules}
                onSave={handleSave}
                onClose={handleClose}
            />
        </div>
    );
}
