import type { BadgeProps } from "@/features/global/types/badge.types"

export type StatusTone = "success" | "warning" | "danger" | "info" | "muted"

export interface StatusBadgeProps extends Pick<BadgeProps, "size" | "tooltip" | "children"> {
    tone: StatusTone
}
