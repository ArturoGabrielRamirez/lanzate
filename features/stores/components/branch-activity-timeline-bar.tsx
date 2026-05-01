"use client";

import { cn } from "@/features/shadcn/utils/cn";
import type { BranchActivityTimelineBarProps } from "@/features/stores/types/branch-detail.types";

export function BranchActivityTimelineBar({
  visibleHours,
  activeHour,
  progress,
  onHourClick,
}: BranchActivityTimelineBarProps) {
  return (
    <div className="relative w-72 shrink-0 rounded-md border border-border bg-background/40">
      <div
        className="grid"
        style={{ gridTemplateColumns: `repeat(${visibleHours.length}, 1fr)` }}
      >
        {visibleHours.map((hour) => (
          <button
            key={hour.hour}
            type="button"
            className={cn(
              "relative flex h-8 items-center justify-center border-r border-border text-[10px] text-muted-foreground last:border-r-0",
              hour.hour === activeHour && "bg-primary/10 text-primary",
              hour.orders.length > 0 && "font-semibold text-foreground",
            )}
            onClick={onHourClick}
          >
            {hour.label}
            {hour.orders.length > 0 && (
              <span className="absolute bottom-1 h-1 w-1 rounded-full bg-primary" />
            )}
          </button>
        ))}
      </div>
      <span
        aria-hidden="true"
        className="pointer-events-none absolute top-0 h-full w-px bg-primary shadow-[0_0_12px_hsl(var(--primary))]"
        style={{ left: `${progress}%` }}
      />
    </div>
  );
}
