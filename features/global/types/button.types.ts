import { type VariantProps } from "class-variance-authority"

import { type buttonVariants } from "@/features/global/components/button/button"

type ShadcnButtonSize = NonNullable<VariantProps<typeof buttonVariants>["size"]>

/**
 * `field` and `icon-field` are the controls of a filter row or toolbar: 36px like `lg` / `icon-lg`,
 * with the corner radius of the form fields (FIELD_RADIUS_CLASSNAME), so the search box, the
 * selects and the buttons of the row read as one set.
 */
export type ButtonSize = ShadcnButtonSize | "field" | "icon-field"

export interface ButtonProps
    extends React.ButtonHTMLAttributes<HTMLButtonElement>,
    Omit<VariantProps<typeof buttonVariants>, "size"> {
    size?: ButtonSize | null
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