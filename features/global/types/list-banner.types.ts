import type { ReactNode } from "react"

export type ListBannerVariant = "info" | "warning" | "success" | "destructive"

export interface ListBannerAction {
    label: string
    href?: string
    onClick?: () => void
}

/**
 * Plain data a feature's `build*Banner` function returns (texts already translated).
 * A page spreads it into `<ListBanner {...spec} />`.
 */
export interface ListBannerSpec {
    variant: ListBannerVariant
    title?: string
    message?: string
    action?: ListBannerAction
}

export interface ListBannerProps extends ListBannerSpec {
    icon?: ReactNode
    /** Rendered instead of `message` when present. */
    children?: ReactNode
    /** Shows a close button when given. */
    onDismiss?: () => void
}
