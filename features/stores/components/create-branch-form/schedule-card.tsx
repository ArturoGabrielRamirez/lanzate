"use client";

import { AlertTriangle, Trash2 } from "lucide-react";
import { useTranslations } from "next-intl";
import { useState } from "react";

import { Button } from "@/features/global/components/button/button";
import { ConfirmDialog } from "@/features/global/components/dialog/confirm-dialog";
import {
    Tooltip,
    TooltipContent,
    TooltipTrigger,
} from "@/features/global/components/tooltip/tooltip";
import { Text } from "@/features/global/components/typography/text/text";
import { cn } from "@/features/shadcn/utils/cn";
import type { ScheduleCardProps } from "@/features/stores/types/branch";

import type { KeyboardEvent, MouseEvent } from "react";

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
    const [confirmOpen, setConfirmOpen] = useState(false);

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
        setConfirmOpen(true);
    };

    const handleConfirmRemove = () => {
        setConfirmOpen(false);
        onRemove(index);
    };

    const handleWarningClick = (e: MouseEvent<HTMLButtonElement>) => {
        e.stopPropagation();
    };

    const hasOverlap = overlaps.length > 0;

    return (
        <>
        {/* Exception: stays a div with role="button" because the card holds its own buttons (a native button cannot nest another) */}
        <div
            role="button"
            tabIndex={0}
            onClick={handleEdit}
            onKeyDown={handleKeyDown}
            aria-label={t("editSchedule", { n: index + 1 })}
            className={cn(
                "flex w-full items-center justify-between gap-3 rounded-lg border p-3 text-left transition-colors focus-visible:outline-none focus-visible:ring-3 focus-visible:ring-ring/50 cursor-pointer",
                hasOverlap
                    ? "border-yellow-500/50 bg-yellow-500/5 hover:bg-yellow-500/10"
                    : "hover:bg-accent/40"
            )}
        >
            {/* Left cluster: label + time range + day pills */}
            <div className="flex min-w-0 flex-1 flex-col gap-1.5">
                <div className="flex items-center gap-2">
                    <span className="relative flex items-center gap-1.5 text-sm font-semibold">
                        {t("scheduleLabel", { n: index + 1 })}
                        {hasOverlap && (
                            <span className="relative flex h-2 w-2">
                                <span className="absolute inline-flex h-full w-full animate-ping rounded-full bg-yellow-500 opacity-75" />
                                <span className="relative inline-flex h-2 w-2 rounded-full bg-yellow-500" />
                            </span>
                        )}
                    </span>
                    <span className="text-xs text-muted-foreground tabular-nums">
                        {slot.openTime} – {slot.closeTime}
                    </span>
                </div>

                {/* Only active days — read-only tags, no interactive styling */}
                <div className="flex flex-wrap gap-1">
                    {slot.days.length === 0 ? (
                        <Text as="span" size="2xs" className="italic">
                            {t("noDays")}
                        </Text>
                    ) : (
                        slot.days.map((day) => {
                            const shortKey = day.slice(0, 3);
                            return (
                                <Tooltip key={day}>
                                    <TooltipTrigger asChild>
                                        <span className="rounded border border-border/60 bg-muted/50 px-1.5 py-px text-[10px] font-medium text-muted-foreground select-none">
                                            {t(`days.${shortKey}`)}
                                        </span>
                                    </TooltipTrigger>
                                    <TooltipContent>
                                        {t(`daysFull.${shortKey}`)}
                                    </TooltipContent>
                                </Tooltip>
                            );
                        })
                    )}
                </div>
            </div>

            {/* Right cluster: overlap warning + delete */}
            <div className="flex shrink-0 items-center gap-1">
                {hasOverlap && (
                    <Tooltip>
                        <TooltipTrigger asChild>
                            <Button
                              variant="ghost"
                              size="icon-sm"
                              onClick={handleWarningClick}
                              aria-label={t("overlapBadge")}
                              className="text-destructive! hover:bg-destructive/10"
                            >
                                <AlertTriangle className="size-4" />
                            </Button>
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

        <ConfirmDialog
            open={confirmOpen}
            onOpenChange={setConfirmOpen}
            title={t("deleteConfirmTitle", { n: index + 1 })}
            description={t("deleteConfirmDescription", { n: index + 1 })}
            variant="destructive"
            onConfirm={handleConfirmRemove}
        />
        </>
    );
}
