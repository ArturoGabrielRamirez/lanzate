import type { ItemIconVariant } from "@/features/global/types/item.types"

export interface EmptyStateProps {
    icon: React.ReactNode
    title: React.ReactNode
    description?: React.ReactNode
    /** Button or link shown under the text, e.g. "create the first one" or "clear filters". */
    action?: React.ReactNode
    iconVariant?: ItemIconVariant
    /** Corner radius of the frame and the icon box. Always `control` (4px, same as the form fields and the rest of the project); no other value is offered. */
    rounded?: "control"
    /** `compact` for small cards and side panels, `default` for the main area of a page. */
    size?: "compact" | "default"
    className?: string
}
