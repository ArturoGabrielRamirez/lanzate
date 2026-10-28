"use client"

import { X } from "lucide-react"
import { useTranslations } from "next-intl"
import * as React from "react"


import { dialogContentVariants } from "@/features/global/components/dialog/dialog-variants"
import { DialogContext } from "@/features/global/contexts/dialog-context"
import { useDialogContext } from "@/features/global/hooks/use-dialog-context"
import { useIsMobile } from "@/features/global/hooks/use-mobile"
import { useModalShortcutBlock } from "@/features/global/hooks/use-modal-shortcut-block"
import type {
    DialogCloseProps,
    DialogContentProps,
    DialogDescriptionProps,
    DialogFooterProps,
    DialogHeaderProps,
    DialogProps,
    DialogTitleProps,
} from "@/features/global/types/dialog.types"
import {
    Dialog as ShadcnDialog,
    DialogClose as ShadcnDialogClose,
    DialogContent as ShadcnDialogContent,
    DialogDescription as ShadcnDialogDescription,
    DialogFooter as ShadcnDialogFooter,
    DialogHeader as ShadcnDialogHeader,
    DialogOverlay as ShadcnDialogOverlay,
    DialogPortal as ShadcnDialogPortal,
    DialogTitle as ShadcnDialogTitle,
    DialogTrigger as ShadcnDialogTrigger,
} from "@/features/shadcn/components/ui/dialog"
import {
    Drawer,
    DrawerClose,
    DrawerContent,
    DrawerDescription,
    DrawerFooter,
    DrawerHeader,
    DrawerTitle,
    DrawerTrigger,
} from "@/features/shadcn/components/ui/drawer"
import { cn } from "@/features/shadcn/utils/cn"


// ---- Root ----

function Dialog({ responsive = "default", nested = false, children, ...props }: DialogProps) {
    const isMobile = useIsMobile()
    const useDrawer = responsive === "drawer-mobile" && isMobile

    return (
        <DialogContext.Provider value={{ responsive, isMobile }}>
            {useDrawer
                ? <Drawer nested={nested} {...props}>{children}</Drawer>
                : <ShadcnDialog {...props}>{children}</ShadcnDialog>}
        </DialogContext.Provider>
    )
}
Dialog.displayName = "Dialog"

// ---- Trigger ----

const DialogTrigger = React.forwardRef<
    HTMLButtonElement,
    React.ComponentPropsWithoutRef<typeof ShadcnDialogTrigger>
>(({ className, children, ...props }, ref) => {
    const { responsive, isMobile } = useDialogContext()
    const useDrawer = responsive === "drawer-mobile" && isMobile
    const Comp = useDrawer ? DrawerTrigger : ShadcnDialogTrigger

    return (
        <Comp ref={ref} data-slot="dialog-trigger" className={className} {...props}>
            {children}
        </Comp>
    )
})
DialogTrigger.displayName = "DialogTrigger"

// Tiny component that increments modalDepth only while it is mounted.
// Placed INSIDE the portal content so it only mounts when the dialog is actually open.
function ModalBlock() {
    useModalShortcutBlock()
    return null
}

// ---- Content ----

const DialogContent = React.forwardRef<HTMLDivElement, DialogContentProps>(
    ({ className, size, showClose = true, children, ...props }, ref) => {
        const { responsive, isMobile } = useDialogContext()
        const t = useTranslations("global.dialog")

        // drawer-mobile on mobile → Vaul Drawer
        if (responsive === "drawer-mobile" && isMobile) {
            return (
                <DrawerContent
                    ref={ref}
                    data-slot="dialog-content"
                    className={cn("max-h-[90vh] bg-card", className)}
                    {...props}
                >
                    <ModalBlock />
                    {children}
                </DrawerContent>
            )
        }

        // fullscreen-mobile on mobile → full-screen Radix Dialog
        if (responsive === "fullscreen-mobile" && isMobile) {
            // Strip Radix-specific handlers before spreading onto a plain div.
            // eslint-disable-next-line @typescript-eslint/no-unused-vars
            const { onOpenAutoFocus, onCloseAutoFocus, onEscapeKeyDown, onPointerDownOutside, onInteractOutside, forceMount, ...divProps } = props
            return (
                <ShadcnDialogPortal>
                    <ShadcnDialogOverlay className="backdrop-blur-2xl" />
                    <div
                        ref={ref}
                        role="dialog"
                        data-slot="dialog-content"
                        className={cn(
                            "fixed inset-0 z-50 flex flex-col bg-card",
                            "animate-in fade-in-0 slide-in-from-bottom-4 duration-200",
                            className
                        )}
                        {...divProps}
                    >
                        <ModalBlock />
                        {showClose && (
                            <ShadcnDialogClose className="absolute right-4 top-4 z-10 rounded-sm opacity-70 ring-offset-background transition-opacity hover:opacity-100 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring focus-visible:ring-offset-2">
                                <X className="h-4 w-4" />
                                <span className="sr-only">{t("close")}</span>
                            </ShadcnDialogClose>
                        )}
                        {children}
                    </div>
                </ShadcnDialogPortal>
            )
        }

        // default / desktop → standard centered Radix Dialog with CVA size
        return (
            <ShadcnDialogContent
                ref={ref}
                data-slot="dialog-content"
                showCloseButton={showClose}
                className={cn(dialogContentVariants({ size }), "bg-card shadow-sm", className)}
                {...props}
            >
                <ModalBlock />
                {children}
            </ShadcnDialogContent>
        )
    }
)
DialogContent.displayName = "DialogContent"

// ---- Header ----

function DialogHeader({ className, ...props }: DialogHeaderProps) {
    const { responsive, isMobile } = useDialogContext()

    if (responsive === "drawer-mobile" && isMobile) {
        return (
            <DrawerHeader
                data-slot="dialog-header"
                className={cn("border-b border-border pb-4 mb-2", className)}
                {...props}
            />
        )
    }

    if (responsive === "fullscreen-mobile" && isMobile) {
        return (
            <div
                data-slot="dialog-header"
                className={cn("flex flex-col space-y-1.5 p-6 pb-0", className)}
                {...props}
            />
        )
    }

    return <ShadcnDialogHeader data-slot="dialog-header" className={className} {...props} />
}
DialogHeader.displayName = "DialogHeader"

// ---- Footer ----

function DialogFooter({ className, ...props }: DialogFooterProps) {
    const { responsive, isMobile } = useDialogContext()

    if (responsive === "drawer-mobile" && isMobile) {
        return <DrawerFooter data-slot="dialog-footer" className={className} {...props} />
    }

    if (responsive === "fullscreen-mobile" && isMobile) {
        return (
            <div
                data-slot="dialog-footer"
                className={cn("mt-auto flex flex-col gap-2 p-6 pt-0", className)}
                {...props}
            />
        )
    }

    return <ShadcnDialogFooter data-slot="dialog-footer" className={className} {...props} />
}
DialogFooter.displayName = "DialogFooter"

// ---- Title ----

const DialogTitle = React.forwardRef<HTMLHeadingElement, DialogTitleProps>(
    ({ className, ...props }, ref) => {
        const { responsive, isMobile } = useDialogContext()

        if (responsive === "drawer-mobile" && isMobile) {
            return (
                <DrawerTitle
                    ref={ref}
                    data-slot="dialog-title"
                    className={cn("font-mono text-lg", className)}
                    {...props}
                />
            )
        }

        return (
            <ShadcnDialogTitle
                ref={ref}
                data-slot="dialog-title"
                className={cn("font-mono text-lg", className)}
                {...props}
            />
        )
    }
)
DialogTitle.displayName = "DialogTitle"

// ---- Description ----

const DialogDescription = React.forwardRef<HTMLParagraphElement, DialogDescriptionProps>(
    ({ className, ...props }, ref) => {
        const { responsive, isMobile } = useDialogContext()

        if (responsive === "drawer-mobile" && isMobile) {
            return (
                <DrawerDescription
                    ref={ref}
                    data-slot="dialog-description"
                    className={className}
                    {...props}
                />
            )
        }

        return (
            <ShadcnDialogDescription
                ref={ref}
                data-slot="dialog-description"
                className={className}
                {...props}
            />
        )
    }
)
DialogDescription.displayName = "DialogDescription"

// ---- Close ----

const DialogClose = React.forwardRef<HTMLButtonElement, DialogCloseProps>(
    ({ className, children, ...props }, ref) => {
        const { responsive, isMobile } = useDialogContext()

        if (responsive === "drawer-mobile" && isMobile) {
            return (
                <DrawerClose ref={ref} data-slot="dialog-close" className={className} {...props}>
                    {children}
                </DrawerClose>
            )
        }

        return (
            <ShadcnDialogClose ref={ref} data-slot="dialog-close" className={className} {...props}>
                {children}
            </ShadcnDialogClose>
        )
    }
)
DialogClose.displayName = "DialogClose"

export {
    Dialog,
    DialogClose,
    DialogContent,
    dialogContentVariants,
    DialogDescription,
    DialogFooter,
    DialogHeader,
    DialogTitle,
    DialogTrigger,
}
