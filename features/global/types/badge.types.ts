import { type VariantProps } from "class-variance-authority"

import { type badgeVariants } from "@/features/global/components/badge/badge-variants"

export type BadgeVariant = VariantProps<typeof badgeVariants>["variant"]

export interface BadgeProps
    extends React.HTMLAttributes<HTMLSpanElement>,
    VariantProps<typeof badgeVariants> {
    tooltip?: string
    /** Square status dot before the label. Defaults to on for the status variants (success, danger, warning, info); pass `false` to hide it. */
    statusDot?: boolean
    /** Pulsing notification dot on the top-right corner. */
    showDot?: boolean
    pulse?: boolean
}
