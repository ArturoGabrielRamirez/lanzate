"use client"

import { selectableChipVariants } from "@/features/global/components/selectable-chip/selectable-chip-variants"
import { type SelectableChipProps } from "@/features/global/types/selectable-chip.types"
import { cn } from "@/features/shadcn/utils/cn"

/**
 * Clickable option that is either chosen or not (card brands, filters, tags).
 * Looks like the global Badge but behaves like a toggle button.
 */
function SelectableChip({ className, selected, selectedDot = true, size, tone, children, ...props }: SelectableChipProps) {
    return (
        // This is the chip's own button (the primitive), so it is native on purpose
        <button
            type="button"
            aria-pressed={selected}
            className={cn(selectableChipVariants({ selected, size, tone }), className)}
            {...props}
        >
            {selected && selectedDot && <span aria-hidden="true" className="size-1.5 shrink-0 bg-current" />}
            {children}
        </button>
    )
}

export { SelectableChip }
