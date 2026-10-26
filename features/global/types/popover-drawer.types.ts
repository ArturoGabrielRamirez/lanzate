import type { ReactNode } from 'react'

export interface PopoverDrawerProps {
    /** Element that opens the panel. Rendered with `asChild`, so pass a single button. */
    trigger: ReactNode
    /** Heading of the panel (popover heading on desktop, drawer title on phones). */
    title: string
    /** Label of the full-width close button shown at the bottom of the phone drawer. */
    closeLabel: string
    /** Panel content. Pass a function to receive `close` (e.g. to close on link click). */
    children: ReactNode | ((close: () => void) => ReactNode)
    /** Extra classes for the desktop popover (default width is `w-80`). */
    contentClassName?: string
    align?: 'start' | 'center' | 'end'
}
