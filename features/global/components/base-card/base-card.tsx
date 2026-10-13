"use client"

import * as React from "react"

import {
    baseCardDescriptionSizeVariants,
    baseCardFooterAlignVariants,
    baseCardLayoutVariants,
    baseCardSectionPaddingVariants,
    baseCardTitleSizeVariants,
    baseCardVariants,
} from "@/features/global/components/base-card/base-card-variants"
import { BaseSurface } from "@/features/global/components/base-surface/base-surface"
import { BaseCardContext } from "@/features/global/contexts/base-card-context"
import { useBaseCardContext } from "@/features/global/hooks/use-base-card-context"
import type {
    BaseCardContentProps,
    BaseCardExpandableProps,
    BaseCardFooterProps,
    BaseCardHeaderProps,
    BaseCardProps,
} from "@/features/global/types/base-card.types"
import { cn } from "@/features/shadcn/utils/cn"

// ─── Root ────────────────────────────────────────────────────────────────────

function BaseCard({
    className,
    variant = "default",
    padding = "none",
    rounded = "sm",
    hover = "none",
    asChild,
    size = "md",
    divided = false,
    layout = "column",
    columnGap = "none",
    expandable = false,
    expanded: controlledExpanded,
    defaultExpanded = false,
    onExpandedChange,
    children,
    ref,
    ...props
}: BaseCardProps) {
    const isRow = layout === "row"

    const [internalExpanded, setInternalExpanded] = React.useState(defaultExpanded)
    const isControlled = controlledExpanded !== undefined
    const expanded = isControlled ? controlledExpanded : internalExpanded

    const onToggleExpand = React.useCallback(() => {
        const next = !expanded
        if (!isControlled) setInternalExpanded(next)
        onExpandedChange?.(next)
    }, [expanded, isControlled, onExpandedChange])

    const dividedClasses = divided
        ? isRow
            ? "[&>[data-slot=base-card-content]]:border-l [&>[data-slot=base-card-content]]:border-border [&>[data-slot=base-card-footer]]:border-l [&>[data-slot=base-card-footer]]:border-border"
            : "[&>[data-slot=base-card-content]]:border-t [&>[data-slot=base-card-content]]:border-border [&>[data-slot=base-card-footer]]:border-t [&>[data-slot=base-card-footer]]:border-border"
        : undefined

    return (
        <BaseCardContext.Provider
            value={{
                variant: variant ?? "default",
                size: size ?? "md",
                divided: divided ?? false,
                layout: layout ?? "column",
                columnGap: columnGap ?? "none",
                expanded,
                expandable: expandable ?? false,
                onToggleExpand,
            }}
        >
            <BaseSurface
                ref={ref}
                data-slot="base-card"
                data-layout={layout}
                variant={variant}
                padding={padding}
                rounded={rounded}
                hover={hover}
                asChild={asChild}
                className={cn(
                    baseCardVariants({ size }),
                    baseCardLayoutVariants({ layout, columnGap }),
                    expandable && isRow && "flex-wrap",
                    dividedClasses,
                    className
                )}
                {...props}
            >
                {children}
            </BaseSurface>
        </BaseCardContext.Provider>
    )
}

BaseCard.displayName = "BaseCard"

// ─── Header ──────────────────────────────────────────────────────────────────

function BaseCardHeader({
    className,
    icon,
    title,
    description,
    action,
    actionClassName,
    meta,
    children,
    ref,
    ...props
}: BaseCardHeaderProps) {
    const { size, layout } = useBaseCardContext()
    const isRow = layout === "row"

    return (
        <div
            ref={ref}
            data-slot="base-card-header"
            className={cn(
                baseCardSectionPaddingVariants({ size }),
                "relative",
                // Column mode: css grid for action slot
                !isRow && "grid auto-rows-min gap-y-1",
                !isRow && (action ? "grid-cols-[1fr_auto]" : "grid-cols-1"),
                // Row mode: flex-row distributed column
                isRow && "flex flex-1 min-w-0 items-center gap-3",
                className
            )}
            {...props}
        >
            {isRow ? (
                // ─── Row mode: icon + text block inline, action inline ───────
                <>
                    {icon && (
                        <div data-slot="base-card-header-icon" className="shrink-0">
                            {icon}
                        </div>
                    )}
                    <div className="min-w-0 flex-1">
                        {title && (
                            <div
                                data-slot="base-card-title"
                                className={baseCardTitleSizeVariants({ size })}
                            >
                                {title}
                            </div>
                        )}
                        {description && (
                            <div
                                data-slot="base-card-description"
                                className={baseCardDescriptionSizeVariants({ size })}
                            >
                                {description}
                            </div>
                        )}
                    </div>
                    {action && (
                        <div
                            data-slot="base-card-action"
                            className={cn("shrink-0", actionClassName)}
                        >
                            {action}
                        </div>
                    )}
                    {meta && (
                        <div
                            data-slot="base-card-meta"
                            className="flex flex-wrap items-center gap-1.5"
                        >
                            {meta}
                        </div>
                    )}
                    {children}
                </>
            ) : (
                // ─── Column mode: original grid layout ───────────────────────
                <>
                    <div className="flex min-w-0 items-start gap-3">
                        {icon && (
                            <div data-slot="base-card-header-icon" className="mt-0.5 shrink-0">
                                {icon}
                            </div>
                        )}
                        <div className="min-w-0 flex-1">
                            {title && (
                                <div
                                    data-slot="base-card-title"
                                    className={baseCardTitleSizeVariants({ size })}
                                >
                                    {title}
                                </div>
                            )}
                            {description && (
                                <div
                                    data-slot="base-card-description"
                                    className={baseCardDescriptionSizeVariants({ size })}
                                >
                                    {description}
                                </div>
                            )}
                        </div>
                    </div>

                    {action && (
                        <div
                            data-slot="base-card-action"
                            className={cn(
                                "col-start-2 row-span-2 row-start-1 self-start justify-self-end",
                                actionClassName
                            )}
                        >
                            {action}
                        </div>
                    )}

                    {meta && (
                        <div
                            data-slot="base-card-meta"
                            className="col-span-full flex flex-wrap items-center gap-1.5 pt-0.5"
                        >
                            {meta}
                        </div>
                    )}

                    {children}
                </>
            )}
        </div>
    )
}

BaseCardHeader.displayName = "BaseCardHeader"

// ─── Content ─────────────────────────────────────────────────────────────────

function BaseCardContent({
    className,
    children,
    ref,
    ...props
}: BaseCardContentProps) {
    const { size, layout } = useBaseCardContext()
    const isRow = layout === "row"

    return (
        <div
            ref={ref}
            data-slot="base-card-content"
            className={cn(
                baseCardSectionPaddingVariants({ size }),
                isRow && "flex-1 min-w-0",
                className
            )}
            {...props}
        >
            {children}
        </div>
    )
}

BaseCardContent.displayName = "BaseCardContent"

// ─── Footer ──────────────────────────────────────────────────────────────────

function BaseCardFooter({
    className,
    align = "between",
    divided,
    children,
    ref,
    ...props
}: BaseCardFooterProps) {
    const { size, divided: cardDivided, layout } = useBaseCardContext()
    const isRow = layout === "row"
    const showDivider = divided ?? cardDivided

    return (
        <div
            ref={ref}
            data-slot="base-card-footer"
            className={cn(
                baseCardSectionPaddingVariants({ size }),
                baseCardFooterAlignVariants({ align }),
                // In row mode footer acts as the trailing actions column (no flex-1)
                isRow && "shrink-0",
                showDivider && (isRow ? "border-l border-border" : "border-t border-border"),
                className
            )}
            {...props}
        >
            {children}
        </div>
    )
}

BaseCardFooter.displayName = "BaseCardFooter"

// ─── Expandable ───────────────────────────────────────────────────────────────

function BaseCardExpandable({
    className,
    children,
    ref,
    ...props
}: BaseCardExpandableProps) {
    const { expanded, layout } = useBaseCardContext()
    const isRow = layout === "row"

    return (
        <div
            ref={ref}
            data-slot="base-card-expandable"
            data-expanded={expanded}
            style={{ transitionTimingFunction: "cubic-bezier(0.34, 1.56, 0.64, 1)" }}
            className={cn(
                "grid transition-[grid-template-rows] duration-500",
                expanded ? "[grid-template-rows:1fr]" : "[grid-template-rows:0fr]",
                isRow && "w-full basis-full col-span-full",
                className
            )}
            {...props}
        >
            <div
                className={cn(
                    "overflow-hidden transition-opacity duration-300",
                    expanded ? "opacity-100 delay-100" : "opacity-0 delay-0"
                )}
            >
                {children}
            </div>
        </div>
    )
}

BaseCardExpandable.displayName = "BaseCardExpandable"

export { BaseCard, BaseCardContent, BaseCardExpandable, BaseCardFooter, BaseCardHeader }
