import { type VariantProps } from "class-variance-authority"

import { type selectableChipVariants } from "@/features/global/components/selectable-chip/selectable-chip-variants"

export interface SelectableChipProps
    extends Omit<React.ButtonHTMLAttributes<HTMLButtonElement>, "type" | "aria-pressed">,
    Omit<VariantProps<typeof selectableChipVariants>, "selected"> {
    /** Whether the option is currently chosen. Exposed to assistive tech as `aria-pressed`. */
    selected: boolean
    /** Square dot before the label while selected. On by default; pass `false` to hide it. */
    selectedDot?: boolean
}
