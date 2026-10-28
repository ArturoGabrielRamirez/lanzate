import { type VariantProps } from "class-variance-authority"

import { type buttonVariants } from "@/features/global/components/button/button"

export interface ButtonProps
    extends React.ButtonHTMLAttributes<HTMLButtonElement>,
    VariantProps<typeof buttonVariants> {
    asChild?: boolean
    startIcon?: React.ReactNode
    endIcon?: React.ReactNode
    isLoading?: boolean
    rounded?: boolean
    tooltip?: string
    noTooltip?: boolean
    canGlow?: boolean
    /** Single letter to display as a ShortcutBadge at the button's corner (inline mode only). */
    shortcutKey?: string
    /** Hides the text label below the `md` breakpoint, leaving only the icon(s) visible. */
    hideTextOnMobile?: boolean
}