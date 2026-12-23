import { FIELD_RADIUS_CLASSNAME } from "@/features/global/constants/form-field.constants"
import type { SwitchVariant } from "@/features/global/types/switch.types"

/**
 * Classes of the global Switch, per variant. The industrial look follows the UI SDK switch
 * (38×22 track with 3px of padding, 16px thumb) with the colors and corners of the ToggleGroup
 * `field` size: the track has the fields' 4px radius and the thumb a smaller one (`rounded-xs`, 2px),
 * so it follows the track's corners. Colors:
 * the track is its tray (`muted` with a 1px `border` line, the same on or off) and the thumb is its
 * option block: `muted-foreground` when off, solid `primary` when on.
 */
export const SWITCH_ROOT_CLASSNAMES: Record<SwitchVariant, string> = {
    industrial: [
        "peer group/switch inline-flex shrink-0 items-center border-0 outline-none transition-[background-color,box-shadow] duration-150",
        "data-[size=default]:h-[22px] data-[size=default]:w-[38px] data-[size=default]:p-[3px]",
        "data-[size=sm]:h-4 data-[size=sm]:w-7 data-[size=sm]:p-[2px]",
        FIELD_RADIUS_CLASSNAME,
        "bg-muted shadow-[inset_0_0_0_1px_var(--border)] hover:enabled:shadow-[inset_0_0_0_1px_var(--muted-foreground)]",
        "focus-visible:ring-[3px] focus-visible:ring-ring/50 disabled:cursor-not-allowed disabled:opacity-50",
    ].join(" "),
    rounded:
        "peer group/switch inline-flex shrink-0 items-center rounded-full border border-transparent shadow-xs transition-all outline-none focus-visible:border-ring focus-visible:ring-[3px] focus-visible:ring-ring/50 disabled:cursor-not-allowed disabled:opacity-50 data-[state=checked]:bg-primary data-[state=unchecked]:bg-input dark:data-[state=unchecked]:bg-input/80 data-[size=default]:h-[1.15rem] data-[size=default]:w-8 data-[size=sm]:h-3.5 data-[size=sm]:w-6",
}

export const SWITCH_THUMB_CLASSNAMES: Record<SwitchVariant, string> = {
    industrial: [
        "pointer-events-none block rounded-xs transition-transform duration-150",
        "group-data-[size=default]/switch:size-4 group-data-[size=sm]/switch:size-3",
        "bg-muted-foreground data-[state=checked]:bg-primary",
        "data-[state=unchecked]:translate-x-0 group-data-[size=default]/switch:data-[state=checked]:translate-x-4 group-data-[size=sm]/switch:data-[state=checked]:translate-x-3",
    ].join(" "),
    rounded:
        "pointer-events-none block rounded-full bg-background ring-0 transition-transform group-data-[size=default]/switch:size-4 group-data-[size=sm]/switch:size-3 data-[state=checked]:translate-x-[calc(100%-2px)] data-[state=unchecked]:translate-x-0 dark:data-[state=unchecked]:bg-foreground dark:data-[state=checked]:bg-primary-foreground",
}
