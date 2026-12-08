import { type VariantProps } from "class-variance-authority"

import {
    type ICON_COLOR_HUES,
    type itemIconContainerVariants,
    type itemVariants,
} from "@/features/global/components/item/item-variants"
import type { BaseSurfaceProps } from "@/features/global/types/base-surface.types"

export type ItemIconVariant = NonNullable<
    VariantProps<typeof itemIconContainerVariants>["iconVariant"]
>

/** The subset of `ItemIconVariant` backed by a literal Tailwind color palette, for which `iconBgOpacity` applies. */
export type ItemIconColorVariant = keyof typeof ICON_COLOR_HUES

export type ItemIconRounded = NonNullable<
    VariantProps<typeof itemIconContainerVariants>["rounded"]
>

export type ItemIconSize = NonNullable<
    VariantProps<typeof itemIconContainerVariants>["size"]
>

export type ItemLayout = NonNullable<VariantProps<typeof itemVariants>["layout"]>

export type ItemSize = NonNullable<VariantProps<typeof itemVariants>["size"]>

export type ItemStatusDotColor = "success" | "error" | "warning" | "info"

export interface ItemProps
    extends Omit<BaseSurfaceProps, "children">,
        VariantProps<typeof itemVariants> {
    icon?: React.ReactNode
    label?: React.ReactNode
    description?: React.ReactNode
    /** Extra classes merged onto the description's wrapping element — e.g. to opt out of the default single-line truncation for a longer, multi-line description. */
    descriptionClassName?: string
    meta?: React.ReactNode
    suffix?: React.ReactNode
    iconVariant?: ItemIconVariant
    /** 0-100 background opacity override, recomputed via `color-mix()`. Only applies when `iconVariant` is one of `ItemIconColorVariant`. */
    iconBgOpacity?: number
    /** `soft` renders palette `iconVariant`s (violet, pink, emerald...) as a light tint instead of their default 50% wash. `iconBgOpacity` wins if both are set. */
    iconTint?: "soft"
    /**
     * Four primary corner marks that fade in when the item is hovered (or its wrapping link has
     * keyboard focus) and out when the cursor leaves. Not rendered with `asChild`, since the
     * content there is the single child.
     */
    hoverCorners?: boolean
    iconRounded?: ItemIconRounded
    iconSize?: ItemIconSize
    labelSize?: ItemSize
    showStatusDot?: boolean
    statusDotColor?: ItemStatusDotColor
    animate?: boolean
    /** Shared-layout id (Framer Motion) — only applies when `animate` renders the item as a `motion.div`. */
    layoutId?: string
    selected?: boolean
    grainy?: boolean
    tooltip?: React.ReactNode
    children?: React.ReactNode
    ref?: React.Ref<HTMLDivElement>
    /** Single letter to display as a ShortcutBadge at the item's corner (inline mode only). */
    shortcutKey?: string
}
