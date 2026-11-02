"use client"

import { Slot, Slottable } from "@radix-ui/react-slot"

import {
    baseSurfaceSizeVariants,
    baseSurfaceVariants,
} from "@/features/global/components/base-surface/base-surface-variants"
import { GrainOverlay } from "@/features/global/components/grain-overlay"
import type { BaseSurfaceProps } from "@/features/global/types/base-surface.types"
import { cn } from "@/features/shadcn/utils/cn"

function BaseSurface({
    className,
    variant,
    hover,
    padding,
    rounded,
    interactive,
    grainy,
    asChild,
    ref,
    children,
    ...props
}: BaseSurfaceProps) {
    const Comp = asChild ? Slot : "div"

    return (
        <Comp
            ref={ref}
            data-slot="base-surface"
            data-interactive={interactive || undefined}
            className={cn(
                baseSurfaceVariants({ variant, hover }),
                baseSurfaceSizeVariants({ padding, rounded }),
                interactive && "cursor-pointer select-none active:scale-[0.98]",
                grainy && "overflow-hidden",
                className
            )}
            {...props}
        >
            {grainy && <GrainOverlay />}
            {asChild ? <Slottable>{children}</Slottable> : children}
        </Comp>
    )
}

BaseSurface.displayName = "BaseSurface"

export { BaseSurface, baseSurfaceSizeVariants, baseSurfaceVariants }
