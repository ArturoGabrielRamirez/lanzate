import type { ReactNode } from 'react'

export interface PopoverDrawerProps {
    /** Element that opens the panel. Rendered with `asChild`, so pass a single button. */
    trigger: ReactNode
    /** Heading of the panel (popover heading on desktop, drawer title on phones). */
    title: string
    /** Optional line under the title (popover and drawer): what the panel is for. */
    description?: string
    /** Label of the full-width close button at the bottom of the phone drawer. Without it there is no close button. */
    closeLabel?: string
    /** Panel content. Pass a function to receive `close` (e.g. to close on link click). */
    children: ReactNode | ((close: () => void) => ReactNode)
    /** Extra classes for the desktop popover (default width is `w-80`). */
    contentClassName?: string
    align?: 'start' | 'center' | 'end'
    /** Side of the trigger where the desktop popover opens. Default `bottom`. */
    side?: 'top' | 'right' | 'bottom' | 'left'
    /** Controlled open state. When omitted the component keeps its own. */
    open?: boolean
    onOpenChange?: (open: boolean) => void
    /** Keeps the title only for screen readers. */
    hideTitle?: boolean
    /** Set to false when the content brings its own padding (no padding around it). Default true. */
    padded?: boolean
    /** Render the desktop popover in place instead of in the document body (inside a Dialog). Default true. */
    portal?: boolean
    onOpenAutoFocus?: (event: Event) => void
    onCloseAutoFocus?: (event: Event) => void
}
