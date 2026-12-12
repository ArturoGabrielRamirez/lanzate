"use client"

import Image from "next/image"
import * as React from "react"

import { avatarContentVariants, avatarVariants } from "@/features/global/components/avatar/avatar-variants"
import { Badge } from "@/features/global/components/badge/badge"
import { Tooltip, TooltipContent, TooltipProvider, TooltipTrigger } from "@/features/global/components/tooltip/tooltip"
import { Text } from "@/features/global/components/typography/text/text"
import { type AvatarProps } from "@/features/global/types/avatar.types"
import { getCropStyle } from "@/features/global/utils/media/crop-css"
import { cn } from "@/features/shadcn/utils/cn"


const Avatar = React.forwardRef<HTMLDivElement, AvatarProps>(
    ({ className, src, alt, fallback, children, size = "md", shape = "circle", variant = "default", status = "none", statusColor, tooltip, badge, cropCoords, ...props }, ref) => {
        const [hasError, setHasError] = React.useState(false)

        const avatarContent = (
            <div
                ref={ref}
                className={cn(avatarVariants({ size, shape, className }), "z-0")}
                {...props}
            >
                {/* Status Border Wrapper */}
                {status !== "none" && (
                    <div
                        className={cn(
                            "absolute z-10 -inset-1 border-2",
                            shape === "circle" ? "rounded-full" : "rounded-[4px]",
                            status === "success" && "border-success",
                            status === "error" && "border-destructive"
                        )}
                        style={status === "custom" && statusColor ? { borderColor: statusColor } : undefined}
                    />
                )}

                {/* Main Avatar Content — already has overflow-hidden via avatarContentVariants */}
                <div className={cn(avatarContentVariants({ variant, shape }))}>
                    {src && !hasError ? (
                        src.endsWith('.svg') || src.includes('api.dicebear.com') ? (
                            // eslint-disable-next-line @next/next/no-img-element
                            <img
                                src={src}
                                alt={alt || "Avatar"}
                                className={cn("absolute inset-0 w-full h-full", cropCoords ? undefined : "object-cover")}
                                style={getCropStyle(cropCoords)}
                                onError={() => setHasError(true)}
                            />
                        ) : (
                            <Image
                                src={src}
                                alt={alt || "Avatar"}
                                fill
                                className={cropCoords ? undefined : "object-cover"}
                                style={getCropStyle(cropCoords)}
                                onError={() => setHasError(true)}
                            />
                        )
                    ) : (
                        (children ?? fallback ?? alt?.charAt(0) ?? "?")
                    )}
                </div>

                {/* Optional Badge */}
                {badge && (
                    <div className={cn(
                        "absolute z-30 -bottom-1 -right-1",
                        shape === "circle" && size === "sm" && "-bottom-0.5 -right-0.5"
                    )}>
                        <Badge
                            variant={badge.variant}
                            size={badge.size || "sm"}
                            shape={badge.shape || "circle"}
                            className={cn("border-2 border-background shadow-sm", badge.className)}
                        >
                            {badge.text}
                        </Badge>
                    </div>
                )}
            </div>
        )

        if (tooltip) {
            return (
                <TooltipProvider>
                    <Tooltip>
                        <TooltipTrigger asChild>
                            {avatarContent}
                        </TooltipTrigger>
                        <TooltipContent>
                            <Text size="inherit" tone="inherit">{tooltip}</Text>
                        </TooltipContent>
                    </Tooltip>
                </TooltipProvider>
            )
        }

        return avatarContent
    }
)

Avatar.displayName = "Avatar"

export { Avatar }
