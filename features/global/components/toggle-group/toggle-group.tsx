"use client"

import { toggleGroupItemVariants, toggleGroupVariants } from "@/features/global/components/toggle-group/toggle-group-variants"
import { type ToggleGroupProps } from "@/features/global/types/toggle-group.types"
import { cn } from "@/features/shadcn/utils/cn"

/**
 * Pick exactly one option out of two or three that are always visible
 * (Selling / Buying, Delivery / Pickup). Options sit in a padded tray with a gap.
 * In a filter row use `size="field"`: the tray takes the 36px of the row's other
 * controls (FIELD_HEIGHT_CLASSNAME) instead of growing with its padding (`md` is 40px).
 * To fill the width use `fullWidth="always"`, or `"mobile"` to do it only below md (a filter row
 * that puts the group under the search box on a phone). A count goes in `option.count`.
 */
function ToggleGroup<TValue extends string>({
    options,
    value,
    onValueChange,
    size,
    fullWidth,
    className,
    ...props
}: ToggleGroupProps<TValue>) {
    return (
        <div role="group" className={cn(toggleGroupVariants({ size, fullWidth }), className)} {...props}>
            {options.map((option) => {
                const selected = option.value === value
                return (
                    // This is the toggle's own button (the primitive), so it is native on purpose
                    <button
                        key={option.value}
                        type="button"
                        aria-pressed={selected}
                        disabled={option.disabled}
                        onClick={() => {
                            if (!selected) onValueChange(option.value)
                        }}
                        className={cn(toggleGroupItemVariants({ selected, size, fullWidth }))}
                    >
                        {selected && <span aria-hidden="true" className="size-1.5 shrink-0 bg-current" />}
                        {option.icon}
                        <span className="min-w-0 truncate">{option.label}</span>
                        {option.count !== undefined && <span className="shrink-0">({option.count})</span>}
                    </button>
                )
            })}
        </div>
    )
}

export { ToggleGroup }
