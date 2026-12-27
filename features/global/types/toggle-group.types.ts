import { type VariantProps } from "class-variance-authority"

import { type toggleGroupItemVariants } from "@/features/global/components/toggle-group/toggle-group-variants"

export interface ToggleGroupOption<TValue extends string = string> {
    value: TValue
    label: React.ReactNode
    icon?: React.ReactNode
    disabled?: boolean
    /**
     * Number shown as "(n)" after the label. Pass it here, not inside the label text: with the
     * group at full width the label truncates when it does not fit and the number never does.
     */
    count?: number
}

export interface ToggleGroupProps<TValue extends string = string>
    extends Omit<React.HTMLAttributes<HTMLDivElement>, "onChange" | "role" | "children">,
    Pick<VariantProps<typeof toggleGroupItemVariants>, "size" | "fullWidth"> {
    options: ToggleGroupOption<TValue>[]
    value: TValue
    onValueChange: (value: TValue) => void
    /** Accessible name of the whole group (required: the visible labels only name each option). */
    "aria-label": string
}
