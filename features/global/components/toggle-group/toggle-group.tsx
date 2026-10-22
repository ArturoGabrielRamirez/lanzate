"use client"

import { toggleGroupItemVariants, toggleGroupVariants } from "@/features/global/components/toggle-group/toggle-group-variants"
import { type ToggleGroupProps } from "@/features/global/types/toggle-group.types"
import { cn } from "@/features/shadcn/utils/cn"

/**
 * Pick exactly one option out of two or three that are always visible
 * (Selling / Buying, Delivery / Pickup). Options sit in a padded tray with a gap.
 */
function ToggleGroup<TValue extends string>({
    options,
    value,
    onValueChange,
    size,
    className,
    ...props
}: ToggleGroupProps<TValue>) {
    return (
        <div role="group" className={cn(toggleGroupVariants(), className)} {...props}>
            {options.map((option) => {
                const selected = option.value === value
                return (
                    <button
                        key={option.value}
                        type="button"
                        aria-pressed={selected}
                        disabled={option.disabled}
                        onClick={() => {
                            if (!selected) onValueChange(option.value)
                        }}
                        className={toggleGroupItemVariants({ selected, size })}
                    >
                        {selected && <span aria-hidden="true" className="size-1.5 shrink-0 bg-current" />}
                        {option.icon}
                        {option.label}
                    </button>
                )
            })}
        </div>
    )
}

export { ToggleGroup }
