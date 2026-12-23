"use client"

import { badgeVariants } from "@/features/global/components/badge/badge-variants"
import { Tooltip, TooltipContent, TooltipProvider, TooltipTrigger } from "@/features/global/components/tooltip/tooltip"
import { Text } from "@/features/global/components/typography/text/text"
import { STATUS_DOT_VARIANTS } from "@/features/global/constants/badge.constants"
import { type BadgeProps } from "@/features/global/types/badge.types"
import { cn } from "@/features/shadcn/utils/cn"

function Badge({ className, variant, size, shape, tooltip, statusDot, showDot, pulse, children, ...props }: BadgeProps) {
    const hasStatusDot = shape !== "circle" && (statusDot ?? STATUS_DOT_VARIANTS.has(variant ?? ""))

    const badge = (
        <span
            className={cn(badgeVariants({ variant, size, shape, className }), showDot && "relative", pulse && "animate-pulse")}
            {...props}
        >
            {hasStatusDot && <span aria-hidden="true" className="size-1.5 shrink-0 bg-current" />}
            {children}
            {showDot && (
                <span className="absolute right-0 top-0 flex h-2 w-2">
                    <span className="absolute inline-flex h-full w-full animate-ping rounded-full bg-destructive opacity-75"></span>
                    <span className="relative inline-flex h-2 w-2 rounded-full bg-destructive"></span>
                </span>
            )}
        </span>
    )

    if (tooltip) {
        return (
            <TooltipProvider>
                <Tooltip>
                    <TooltipTrigger asChild>
                        {badge}
                    </TooltipTrigger>
                    <TooltipContent>
                        <Text size="inherit" tone="inherit">{tooltip}</Text>
                    </TooltipContent>
                </Tooltip>
            </TooltipProvider>
        )
    }

    return badge
}

export { Badge, badgeVariants }
