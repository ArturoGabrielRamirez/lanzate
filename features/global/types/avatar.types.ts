import type { BadgeProps } from "@/features/global/types/badge.types"
import type { CropCoords } from "@/features/global/types/media.types"

export type AvatarSize = "xs" | "sm" | "md" | "lg" | "xl"
export type AvatarShape = "circle" | "square"
export type AvatarStatus = "none" | "success" | "error" | "custom"
export type AvatarVariant = "default" | "primary" | "muted" | "warning" | "info" | "success" | "destructive"

export interface AvatarProps extends React.HTMLAttributes<HTMLDivElement> {
    src?: string
    alt?: string
    fallback?: React.ReactNode
    size?: AvatarSize
    shape?: AvatarShape
    variant?: AvatarVariant
    status?: AvatarStatus
    statusColor?: string
    tooltip?: string
    badge?: BadgeProps & { text?: string }
    /** Non-destructive crop coordinates. Applied as inline CSS transform on the inner image. */
    cropCoords?: CropCoords
}
