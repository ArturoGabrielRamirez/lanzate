export interface ImageLightboxProps {
    open: boolean
    onOpenChange: (open: boolean) => void
    src: string
    alt: string
    /** Accessible title announced by screen readers when the viewer opens. */
    title: string
}
