import { type VariantProps } from "class-variance-authority"

import { type badgeVariants } from "@/features/global/components/badge/badge-variants"

export type BadgeVariant = VariantProps<typeof badgeVariants>["variant"]

export interface BadgeProps
    extends React.HTMLAttributes<HTMLDivElement>,
    VariantProps<typeof badgeVariants> {
    tooltip?: string
    showDot?: boolean
    pulse?: boolean
}
