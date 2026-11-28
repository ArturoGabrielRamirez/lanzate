import type { StatusTone } from "@/features/global/types/status-badge.types"

/** Badge variant each semantic status tone renders with. */
export const STATUS_TONE_BADGE_VARIANT: Record<StatusTone, "success" | "warning" | "danger" | "info" | "muted"> = {
    success: "success",
    warning: "warning",
    danger: "danger",
    info: "info",
    muted: "muted",
}
