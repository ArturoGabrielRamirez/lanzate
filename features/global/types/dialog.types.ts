import { type VariantProps } from "class-variance-authority"

import { type dialogContentVariants } from "@/features/global/components/dialog/dialog-variants"

import type * as DialogPrimitive from "@radix-ui/react-dialog"

export type DialogResponsiveVariant = "default" | "fullscreen-mobile" | "drawer-mobile"

export interface DialogProps {
    responsive?: DialogResponsiveVariant
    open?: boolean
    onOpenChange?: (open: boolean) => void
    children?: React.ReactNode
}

export interface DialogContentProps
    extends React.ComponentPropsWithoutRef<typeof DialogPrimitive.Content>,
    VariantProps<typeof dialogContentVariants> {
    showClose?: boolean
}

export type DialogHeaderProps = React.HTMLAttributes<HTMLDivElement>
export type DialogFooterProps = React.HTMLAttributes<HTMLDivElement>
export type DialogTitleProps = React.HTMLAttributes<HTMLHeadingElement>
export type DialogDescriptionProps = React.HTMLAttributes<HTMLParagraphElement>

export interface DialogCloseProps extends React.ButtonHTMLAttributes<HTMLButtonElement> {
    asChild?: boolean
}

export interface DialogContextValue {
    responsive: DialogResponsiveVariant
    isMobile: boolean
}
