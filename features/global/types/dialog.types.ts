import { type VariantProps } from "class-variance-authority"

import { type dialogContentVariants } from "@/features/global/components/dialog/dialog-variants"

import type * as DialogPrimitive from "@radix-ui/react-dialog"

export type DialogResponsiveVariant = "default" | "fullscreen-mobile" | "drawer-mobile"

export interface DialogProps {
    responsive?: DialogResponsiveVariant
    open?: boolean
    onOpenChange?: (open: boolean) => void
    children?: React.ReactNode
    /** Only relevant when responsive="drawer-mobile": renders as a nested drawer (vaul's NestedRoot) instead of a plain Root, for dialogs opened from inside another already-open drawer-mobile dialog. */
    nested?: boolean
}

export interface DialogContentProps
    extends React.ComponentPropsWithoutRef<typeof DialogPrimitive.Content>,
    VariantProps<typeof dialogContentVariants> {
    showClose?: boolean
}

export type DialogHeaderProps = React.HTMLAttributes<HTMLDivElement>
export type DialogFooterProps = React.HTMLAttributes<HTMLDivElement>
/** Everything between DialogHeader and the end of DialogContent (fields, lists, the footer too). */
export type DialogBodyProps = React.HTMLAttributes<HTMLDivElement>
export type DialogTitleProps = React.HTMLAttributes<HTMLHeadingElement>
export type DialogDescriptionProps = React.HTMLAttributes<HTMLParagraphElement>

export interface DialogCloseProps extends React.ButtonHTMLAttributes<HTMLButtonElement> {
    asChild?: boolean
}

export interface DialogContextValue {
    responsive: DialogResponsiveVariant
    isMobile: boolean
    /** True inside a global Dialog; false for the context's default value. */
    inDialog: boolean
    /** Closes the dialog (works whether the dialog is controlled or opened by a DialogTrigger). */
    close: () => void
}
