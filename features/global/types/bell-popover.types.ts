import type { ReactNode } from 'react'

export interface BellPopoverProps {
    /** Number shown on the badge; the badge is hidden when 0 and capped at 99+. */
    count: number
    /** Accessible label of the bell button. */
    ariaLabel: string
    title: string
    description: string
    closeLabel: string
    children: ReactNode | ((close: () => void) => ReactNode)
}

export interface NotificationListRowProps {
    message: string
    /** Already formatted date text. */
    dateLabel: string
    isUnread: boolean
    onClick: () => void
    /** Optional text before the date (e.g. the store name). */
    meta?: string | null
}
