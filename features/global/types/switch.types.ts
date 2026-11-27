import type * as SwitchPrimitive from "@radix-ui/react-switch"
import type { ComponentProps } from "react"

/**
 * `industrial`: square track and thumb, brand color when on (the look of the rest of the app).
 * `rounded`: the pill of the base shadcn switch, kept for a place that needs it.
 */
export type SwitchVariant = "industrial" | "rounded"

export type SwitchSize = "default" | "sm"

export interface SwitchProps extends ComponentProps<typeof SwitchPrimitive.Root> {
    variant?: SwitchVariant
    size?: SwitchSize
}
