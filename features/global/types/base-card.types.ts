import { type VariantProps } from "class-variance-authority"

import type {
    baseCardLayoutVariants,
    baseCardVariants,
} from "@/features/global/components/base-card/base-card-variants"
import type { BaseSurfaceProps } from "@/features/global/types/base-surface.types"

export type BaseCardSize = "sm" | "md" | "lg"
export type BaseCardLayout = "column" | "row"
export type BaseCardColumnGap = "none" | "xs" | "sm" | "md" | "lg" | "xl"

export interface BaseCardContextValue {
    variant: NonNullable<BaseSurfaceProps["variant"]>
    size: BaseCardSize
    divided: boolean
    layout: BaseCardLayout
    columnGap: BaseCardColumnGap
    expanded: boolean
    expandable: boolean
    onToggleExpand: () => void
}

export interface BaseCardProps
    extends Omit<BaseSurfaceProps, "interactive">,
        VariantProps<typeof baseCardVariants>,
        VariantProps<typeof baseCardLayoutVariants> {
    divided?: boolean
    expandable?: boolean
    expanded?: boolean
    defaultExpanded?: boolean
    onExpandedChange?: (expanded: boolean) => void
    ref?: React.Ref<HTMLDivElement>
}

export interface BaseCardExpandableProps extends React.HTMLAttributes<HTMLDivElement> {
    ref?: React.Ref<HTMLDivElement>
}

export interface BaseCardHeaderProps
    extends Omit<React.HTMLAttributes<HTMLDivElement>, "title"> {
    icon?: React.ReactNode
    title?: React.ReactNode
    description?: React.ReactNode
    action?: React.ReactNode
    /** Overrides the action slot's wrapper classes (default: reserves grid space, top-right aligned). Pass e.g. `"absolute right-3 top-3"` to overlay it instead of reserving layout space. */
    actionClassName?: string
    meta?: React.ReactNode
    ref?: React.Ref<HTMLDivElement>
}

export interface BaseCardContentProps extends React.HTMLAttributes<HTMLDivElement> {
    ref?: React.Ref<HTMLDivElement>
}

export interface BaseCardFooterProps extends React.HTMLAttributes<HTMLDivElement> {
    align?: "start" | "end" | "between" | "center"
    divided?: boolean
    ref?: React.Ref<HTMLDivElement>
}
