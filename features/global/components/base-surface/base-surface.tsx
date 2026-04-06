"use client"

import { Slot, Slottable } from "@radix-ui/react-slot"

import {
    baseSurfaceSizeVariants,
    baseSurfaceVariants,
} from "@/features/global/components/base-surface/base-surface-variants"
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
            {grainy && (
                <span
                    aria-hidden="true"
                    className="pointer-events-none absolute inset-0 z-0 rounded-[inherit] opacity-[0.65] mix-blend-overlay dark:opacity-[0.12] dark:mix-blend-normal"
                    style={{
                        backgroundImage: `url("data:image/svg+xml,%3Csvg xmlns='http://www.w3.org/2000/svg' width='300' height='300'%3E%3Cfilter id='n'%3E%3CfeTurbulence type='fractalNoise' baseFrequency='0.85' numOctaves='4' stitchTiles='stitch'/%3E%3C/filter%3E%3Crect width='300' height='300' filter='url(%23n)'/%3E%3C/svg%3E")`,
                        backgroundRepeat: 'repeat',
                        backgroundSize: '200px 200px',
                    }}
                />
            )}
            {asChild ? <Slottable>{children}</Slottable> : children}
        </Comp>
    )
}

BaseSurface.displayName = "BaseSurface"

export { BaseSurface, baseSurfaceSizeVariants, baseSurfaceVariants }
