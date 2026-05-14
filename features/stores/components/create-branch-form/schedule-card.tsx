"use client";

import { AlertTriangle, Trash2 } from "lucide-react";
import { useTranslations } from "next-intl";
import type { KeyboardEvent, MouseEvent } from "react";

import { Button } from "@/features/global/components/button/button";
import {
    Tooltip,
    TooltipContent,
    TooltipTrigger,
} from "@/features/shadcn/components/ui/tooltip";
import { WEEK_DAY_KEYS } from "@/features/stores/constants/create-branch-form";
import type { WeekDayKey } from "@/features/stores/constants/create-branch-form";
import type { ScheduleCardProps } from "@/features/stores/types/branch";

const DAY_KEYS: WeekDayKey[] = [...WEEK_DAY_KEYS];

/**
 * Compact, single-row representation of a schedule group.
 *
 * The whole card behaves like a button (role="button" + Enter/Space handlers)
 * — a div is used instead of a native <button> so the inner trash and
 * overlap-warning buttons remain valid HTML (no nested <button>s). Children
 * call `stopPropagation` so they never trigger an edit.
 */
export function ScheduleCard({
    slot,
    index,
    isLast,
    schedules,
    onRemove,
    onEdit,
    overlaps = [],
}: ScheduleCardProps) {
    const t = useTranslations("store.create.branch.steps.openingHours");

    const handleEdit = () => {
        onEdit(index);
    };

    const handleKeyDown = (e: KeyboardEvent<HTMLDivElement>) => {
        if (e.key === "Enter" || e.key === " ") {
            e.preventDefault();
            onEdit(index);
        }
    };

    const handleRemove = (e: MouseEvent<HTMLButtonElement>) => {
        e.stopPropagation();
        onRemove(index);
    };

    const handleWarningClick = (e: MouseEvent<HTMLButtonElement>) => {
        e.stopPropagation();
    };

    const hasOverlap = overlaps.length > 0;

    return (
        <div
            role="button"
            tabIndex={0}
            onClick={handleEdit}
            onKeyDown={handleKeyDown}
            aria-label={t("editSchedule", { n: index + 1 })}
            className="flex w-full items-center justify-between gap-3 rounded-lg border p-3 text-left transition-colors hover:bg-accent/40 focus-visible:outline-none focus-visible:ring-3 focus-visible:ring-ring/50 cursor-pointer"
        >
            {/* Left cluster: label + time range + day pills */}
            <div className="flex min-w-0 flex-1 flex-col gap-1.5">
                <div className="flex items-center gap-2">
                    <span className="text-sm font-semibold">
                        {t("scheduleLabel", { n: index + 1 })}
                    </span>
                    <span className="text-xs text-muted-foreground tabular-nums">
                        {slot.openTime} – {slot.closeTime}
                    </span>
                </div>

                <div className="flex flex-wrap gap-1">
                    {DAY_KEYS.map((day) => {
                        const active = slot.days.includes(day);
                        const shortKey = day.slice(0, 3);
                        return (
                            <Tooltip key={day}>
                                <TooltipTrigger asChild>
                                    <span
                                        className={[
                                            "rounded-full px-2 py-0.5 text-[10px] font-medium",
                                            active
                                                ? "bg-primary text-primary-foreground"
                                                : "bg-muted text-muted-foreground",
                                        ].join(" ")}
                                    >
                                        {t(`days.${shortKey}`)}
                                    </span>
                                </TooltipTrigger>
                                <TooltipContent>
                                    {t(`daysFull.${shortKey}`)}
                                </TooltipContent>
                            </Tooltip>
                        );
                    })}
                </div>
            </div>

            {/* Right cluster: overlap warning + delete */}
            <div className="flex shrink-0 items-center gap-1">
                {hasOverlap && (
                    <Tooltip>
                        <TooltipTrigger asChild>
                            <button
                                type="button"
                                onClick={handleWarningClick}
                                aria-label={t("overlapBadge")}
                                className="flex size-7 items-center justify-center rounded-md text-destructive hover:bg-destructive/10 focus-visible:outline-none focus-visible:ring-3 focus-visible:ring-ring/50"
                            >
                                <AlertTriangle className="size-4" />
                            </button>
                        </TooltipTrigger>
                        <TooltipContent>
                            <div className="flex flex-col gap-0.5">
                                <span className="font-medium">
                                    {t("overlapBadge")}
                                </span>
                                {overlaps.map((o, i) => {
                                const otherIndex = o.indexA === index ? o.indexB : o.indexA;
                                const other = schedules[otherIndex];
                                const otherTime = other ? `${other.openTime}–${other.closeTime}` : "";
                                return (
                                    <span key={i}>
                                        {t("overlap", {
                                            day: t(`daysFull.${o.day.slice(0, 3)}`),
                                            otherIndex: otherIndex + 1,
                                            otherTime,
                                        })}
                                    </span>
                                );
                            })}
                            </div>
                        </TooltipContent>
                    </Tooltip>
                )}

                <Button
                    type="button"
                    variant="ghost"
                    size="icon"
                    disabled={isLast}
                    onClick={handleRemove}
                    aria-label={t("deleteSchedule")}
                    className="text-muted-foreground hover:text-destructive"
                >
                    <Trash2 className="size-4" />
                </Button>
            </div>
        </div>
    );
}
