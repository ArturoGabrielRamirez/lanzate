import {
    brandContainerVariants,
    brandMarkVariants,
    brandTextVariants,
} from "@/features/global/components/brand/brand-variants"
import { LanzateMark } from "@/features/global/components/brand/lanzate-mark"
import type { BrandProps } from "@/features/global/types/brand.types"
import { cn } from "@/features/shadcn/utils/cn"

function Brand({
    direction = "horizontal",
    align = "center",
    color = "primary",
    size = "md",
    showText = true,
    className,
    ...props
}: BrandProps) {
    return (
        <div
            className={cn(
                brandContainerVariants({ direction, align, size }),
                className
            )}
            {...props}
        >
            <LanzateMark className={brandMarkVariants({ size })} />
            {showText && (
                <span className={brandTextVariants({ color, size })}>
                    Lanzate
                </span>
            )}
        </div>
    )
}

export { Brand, brandContainerVariants, brandMarkVariants, brandTextVariants }
