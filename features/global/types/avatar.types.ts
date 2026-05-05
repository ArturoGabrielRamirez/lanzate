import { BadgeProps } from "@/features/global/types/badge.types"

export type AvatarSize = "sm" | "md" | "lg" | "xl"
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
}