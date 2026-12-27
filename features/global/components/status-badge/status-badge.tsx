import { Badge } from "@/features/global/components/badge/badge"
import { STATUS_TONE_BADGE_VARIANT } from "@/features/global/constants/status-badge.constants"
import type { StatusBadgeProps } from "@/features/global/types/status-badge.types"

function StatusBadge({ tone, children, size = "sm", tooltip }: StatusBadgeProps) {
    return (
        <Badge variant={STATUS_TONE_BADGE_VARIANT[tone]} size={size} tooltip={tooltip}>
            {children}
        </Badge>
    )
}

export { StatusBadge }
