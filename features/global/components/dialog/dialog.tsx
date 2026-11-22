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
    DialogBodyProps,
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

function Dialog({ responsive = "default", nested = false, children, open: openProp, onOpenChange, ...props }: DialogProps) {
    const isMobile = useIsMobile()
    const useDrawer = responsive === "drawer-mobile" && isMobile

    // Always controlled underneath, so the buttons inside can close it (context `close`) even when
    // the caller opens it with a DialogTrigger and passes no `open`.
    const [uncontrolledOpen, setUncontrolledOpen] = React.useState(false)
    const isControlled = openProp !== undefined
    const open = isControlled ? openProp : uncontrolledOpen
    const handleOpenChange = React.useCallback(
        (next: boolean) => {
            if (!isControlled) setUncontrolledOpen(next)
            onOpenChange?.(next)
        },
        [isControlled, onOpenChange],
    )
    const close = React.useCallback(() => handleOpenChange(false), [handleOpenChange])
    const contextValue = React.useMemo(
        () => ({ responsive, isMobile, inDialog: true, close }),
        [responsive, isMobile, close],
    )

    return (
        <DialogContext.Provider value={contextValue}>
            {useDrawer
                ? <Drawer nested={nested} open={open} onOpenChange={handleOpenChange} {...props}>{children}</Drawer>
                : <ShadcnDialog open={open} onOpenChange={handleOpenChange} {...props}>{children}</ShadcnDialog>}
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

// ---- Body ----

/**
 * Wraps what goes between DialogHeader and the end of DialogContent, so the
 * fields get the same side padding as the header and footer:
 * - drawer-mobile on mobile: the drawer has no padding of its own (only its
 *   header and footer do), so the body adds `px-4` (and `pb-4`, so the content never touches the
 *   footer's line; none when the footer is inside the body) and stays a flex column
 *   (a scrolling child with `flex-1 min-h-0` and a footer with `mt-auto` still work);
 * - fullscreen-mobile on mobile: `px-6`, like its header and footer;
 * - desktop: `display: contents`, so its children stay items of the dialog's
 *   own grid (the dialog already has `p-6` and `gap-4`). `className` has no
 *   effect there.
 * A DialogFooter inside the body drops its own side padding in the drawer.
 */
function DialogBody({ className, ...props }: DialogBodyProps) {
    const { responsive, isMobile } = useDialogContext()

    // pb-4: the content never touches the footer's line. When a footer is inside the body (even
    // inside its <form>) the body adds none: that footer puts the space above its line itself (mt-4).
    if (responsive === "drawer-mobile" && isMobile) {
        return <div data-slot="dialog-body" className={cn("flex min-h-0 flex-1 flex-col px-4 pb-4 has-[[data-slot=dialog-footer]]:pb-0", className)} {...props} />
    }

    if (responsive === "fullscreen-mobile" && isMobile) {
        return <div data-slot="dialog-body" className={cn("flex min-h-0 flex-1 flex-col px-6 pb-4 has-[[data-slot=dialog-footer]]:pb-0", className)} {...props} />
    }

    return <div data-slot="dialog-body" className="contents" {...props} />
}
DialogBody.displayName = "DialogBody"

// ---- Footer ----

/**
 * (the shared footer):
 * - a line on top that reaches the dialog's edges even when the footer is nested (inside a <form>);
 *   bleed={false} for the rare footer inside a wrapper with its own side padding or a dialog with p-0;
 * - desktop: `start` on the left, the buttons (children) together on the right; a button with
 *   data-footer-align="start" goes to the left edge (Cancel of a step footer) and stays in the row;
 * - bottom sheet / fullscreen on a phone: `start` on its own row, then the buttons in one row that
 *   share the width (an icon-only button, data-icon-only, keeps its size).
 */
function ActionsFooter({ className, start, separator = true, bleed = true, children, ...props }: Omit<DialogFooterProps, "layout">) {
    const { responsive, isMobile } = useDialogContext()
    const sheet = isMobile && (responsive === "drawer-mobile" || responsive === "fullscreen-mobile")

    const modeClasses = (() => {
        // --dialog-gutter: a dialog whose header and content use another side margin than the standard
        // (the product form, px-3 inside the content) declares it on DialogContent, and a footer that is a
        // direct child lines up with it. Side padding on a phone, so the buttons line up with the content:
        // - a direct child of the sheet (which has no padding of its own) pads like the header and
        //   DialogBody (px-4; px-6 fullscreen);
        // - nested (in DialogBody, a <form>, a padded wrapper): with bleed, a negative margin and the
        //   same padding cancel out (buttons aligned with the wrapper's content, line to the edges);
        //   without bleed, no side padding at all (it would add to the wrapper's own).
        if (responsive === "drawer-mobile" && isMobile) {
            return cn(
                // Inside the body (often inside its <form>) the footer brings the space above its line itself
                "mt-auto flex-col items-stretch py-4 in-data-[slot=dialog-body]:mt-4",
                separator && "border-t border-border",
                // The sheet's header already has a bottom line: right after it (no body) a second line would double it
                "[[data-slot=dialog-header]+&]:border-t-0",
                bleed
                    ? "-mx-4 px-4 [[data-slot=dialog-content]>&]:mx-0 [[data-slot=dialog-content]>&]:px-[var(--dialog-gutter,1rem)]"
                    : "px-0 [[data-slot=dialog-content]>&]:px-[var(--dialog-gutter,1rem)]",
            )
        }
        if (responsive === "fullscreen-mobile" && isMobile) {
            return cn(
                "mt-auto flex-col items-stretch py-4 in-data-[slot=dialog-body]:mt-4",
                separator && "border-t border-border",
                bleed
                    ? "-mx-6 px-6 [[data-slot=dialog-content]>&]:mx-0 [[data-slot=dialog-content]>&]:px-[var(--dialog-gutter,1.5rem)]"
                    : "px-0 [[data-slot=dialog-content]>&]:px-[var(--dialog-gutter,1.5rem)]",
            )
        }
        // Desktop: DialogContent is a grid with p-6; the line reaches its edges at any depth (a footer
        // inside a <form> too) unless bleed={false}
        return cn(
            "flex-row flex-wrap items-center",
            separator && "border-t border-border pt-4",
            bleed && "in-data-[slot=dialog-content]:-mx-6 in-data-[slot=dialog-content]:px-6",
            // A direct child lines its buttons up with the dialog's gutter (default the p-6 of the content).
            // A dialog without padding (p-0) declares --dialog-bleed:0px: then no negative margin, and the
            // footer adds the bottom padding the content does not have (1.5rem - bleed)
            bleed && "[[data-slot=dialog-content]>&]:px-[var(--dialog-gutter,1.5rem)]",
            bleed && "[[data-slot=dialog-content]>&]:mx-[calc(var(--dialog-bleed,1.5rem)*-1)]",
            bleed && "[[data-slot=dialog-content]>&]:pb-[calc(1.5rem-var(--dialog-bleed,1.5rem))]",
        )
    })()

    return (
        <div
            data-slot="dialog-footer"
            data-layout="actions"
            // shrink-0: in a flex-column dialog (a scrolling body above) the footer never gets squeezed
            className={cn("flex shrink-0 gap-2", modeClasses, className)}
            {...props}
        >
            {start && (
                <div
                    data-slot="dialog-footer-start"
                    // On a phone it is its own row: what is in it takes the full width (a lone narrow button looks off)
                    className={cn("flex min-w-0 items-center gap-2", sheet ? "w-full [&>*]:min-w-0 [&>*]:flex-1" : "mr-auto")}
                >
                    {start}
                </div>
            )}
            <div
                data-slot="dialog-footer-actions"
                className={cn(
                    "flex items-center gap-2",
                    sheet
                        ? "w-full [&>*]:min-w-0 [&>*]:flex-1 [&>[data-icon-only]]:flex-none"
                        : "flex-1 justify-end [&>[data-footer-align=start]]:mr-auto max-sm:w-full max-sm:[&>*]:flex-1 max-sm:[&>[data-icon-only]]:flex-none",
                )}
            >
                {children}
            </div>
        </div>
    )
}

function DialogFooter({ className, layout = "actions", start, separator, bleed, ...props }: DialogFooterProps) {
    const { responsive, isMobile } = useDialogContext()

    if (layout === "actions") {
        return <ActionsFooter className={className} start={start} separator={separator} bleed={bleed} {...props} />
    }

    // layout="legacy": the old stacked shadcn footer, kept only for the public store's checkout
    // confirmation (features/storefront is not touched)

    if (responsive === "drawer-mobile" && isMobile) {
        // Inside a DialogBody the body already pads the sides
        return <DrawerFooter data-slot="dialog-footer" className={cn("in-data-[slot=dialog-body]:px-0", className)} {...props} />
    }

    if (responsive === "fullscreen-mobile" && isMobile) {
        return (
            <div
                data-slot="dialog-footer"
                className={cn("mt-auto flex flex-col gap-2 p-6 pt-0 in-data-[slot=dialog-body]:px-0", className)}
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
    DialogBody,
    DialogClose,
    DialogContent,
    dialogContentVariants,
    DialogDescription,
    DialogFooter,
    DialogHeader,
    DialogTitle,
    DialogTrigger,
}
