import { type VariantProps } from "class-variance-authority"

import {
    type itemIconContainerVariants,
    type itemVariants,
} from "@/features/global/components/item/item-variants"
import type { BaseSurfaceProps } from "@/features/global/types/base-surface.types"

export type ItemIconVariant = NonNullable<
    VariantProps<typeof itemIconContainerVariants>["iconVariant"]
>

export type ItemIconRounded = NonNullable<
    VariantProps<typeof itemIconContainerVariants>["rounded"]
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
    meta?: React.ReactNode
    suffix?: React.ReactNode
    iconVariant?: ItemIconVariant
    iconRounded?: ItemIconRounded
    iconSize?: ItemSize
    labelSize?: ItemSize
    showStatusDot?: boolean
    statusDotColor?: ItemStatusDotColor
    animate?: boolean
    selected?: boolean
    grainy?: boolean
    tooltip?: React.ReactNode
    children?: React.ReactNode
    ref?: React.Ref<HTMLDivElement>
    /** Single letter to display as a ShortcutBadge at the item's corner (inline mode only). */
    shortcutKey?: string
}
