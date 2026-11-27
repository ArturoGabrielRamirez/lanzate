"use client"

import * as SwitchPrimitive from "@radix-ui/react-switch"

import { SWITCH_ROOT_CLASSNAMES, SWITCH_THUMB_CLASSNAMES } from "@/features/global/constants/switch.constants"
import type { SwitchProps } from "@/features/global/types/switch.types"
import { cn } from "@/features/shadcn/utils/cn"

/**
 * On / off switch. Industrial by default: a square track with a 1px inset line and a square thumb
 * that slides across; off it is hollow, on it fills with the brand color. `variant="rounded"` gives
 * back the pill of the base shadcn switch. Use `SwitchField` for a switch with its label.
 *
 * It always needs an accessible name (`aria-label` or a `label` around it): `SwitchField` makes
 * that mandatory.
 */
function Switch({ className, variant = "industrial", size = "default", ...props }: SwitchProps) {
    return (
        <SwitchPrimitive.Root
            data-slot="switch"
            data-size={size}
            className={cn(SWITCH_ROOT_CLASSNAMES[variant], className)}
            {...props}
        >
            <SwitchPrimitive.Thumb data-slot="switch-thumb" className={SWITCH_THUMB_CLASSNAMES[variant]} />
        </SwitchPrimitive.Root>
    )
}

export { Switch }
