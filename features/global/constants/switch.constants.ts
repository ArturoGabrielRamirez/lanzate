import type { SwitchVariant } from "@/features/global/types/switch.types"

/**
 * Classes of the global Switch, per variant. The industrial look follows the UI SDK switch
 * (square 38×22 track with 3px of padding, square 16px thumb, 1px inset line) with the app's own
 * tokens: off is hollow, on fills with `primary`.
 */
export const SWITCH_ROOT_CLASSNAMES: Record<SwitchVariant, string> = {
    industrial: [
        "peer group/switch inline-flex shrink-0 items-center rounded-none border-0 outline-none transition-[background-color,box-shadow] duration-150",
        "data-[size=default]:h-[22px] data-[size=default]:w-[38px] data-[size=default]:p-[3px]",
        "data-[size=sm]:h-4 data-[size=sm]:w-7 data-[size=sm]:p-[2px]",
        "bg-background shadow-[inset_0_0_0_1px_var(--input)] hover:enabled:shadow-[inset_0_0_0_1px_var(--muted-foreground)]",
        "data-[state=checked]:bg-primary data-[state=checked]:shadow-[inset_0_0_0_1px_var(--primary)] data-[state=checked]:hover:enabled:shadow-[inset_0_0_0_1px_var(--primary)]",
        "focus-visible:ring-[3px] focus-visible:ring-ring/50 disabled:cursor-not-allowed disabled:opacity-50",
    ].join(" "),
    rounded:
        "peer group/switch inline-flex shrink-0 items-center rounded-full border border-transparent shadow-xs transition-all outline-none focus-visible:border-ring focus-visible:ring-[3px] focus-visible:ring-ring/50 disabled:cursor-not-allowed disabled:opacity-50 data-[state=checked]:bg-primary data-[state=unchecked]:bg-input dark:data-[state=unchecked]:bg-input/80 data-[size=default]:h-[1.15rem] data-[size=default]:w-8 data-[size=sm]:h-3.5 data-[size=sm]:w-6",
}

export const SWITCH_THUMB_CLASSNAMES: Record<SwitchVariant, string> = {
    industrial: [
        "pointer-events-none block rounded-none transition-transform duration-150",
        "group-data-[size=default]/switch:size-4 group-data-[size=sm]/switch:size-3",
        "bg-transparent shadow-[inset_0_0_0_1px_var(--muted-foreground)]",
        "data-[state=checked]:bg-primary-foreground data-[state=checked]:shadow-[0_2px_3px_-1px_rgb(0_0_0/0.4)]",
        "data-[state=unchecked]:translate-x-0 group-data-[size=default]/switch:data-[state=checked]:translate-x-4 group-data-[size=sm]/switch:data-[state=checked]:translate-x-3",
    ].join(" "),
    rounded:
        "pointer-events-none block rounded-full bg-background ring-0 transition-transform group-data-[size=default]/switch:size-4 group-data-[size=sm]/switch:size-3 data-[state=checked]:translate-x-[calc(100%-2px)] data-[state=unchecked]:translate-x-0 dark:data-[state=unchecked]:bg-foreground dark:data-[state=checked]:bg-primary-foreground",
}
