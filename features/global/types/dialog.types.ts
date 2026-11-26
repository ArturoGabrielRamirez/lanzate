import { type VariantProps } from "class-variance-authority"

import { type dialogContentVariants } from "@/features/global/components/dialog/dialog-variants"
import type { ActionKind } from "@/features/global/types/action-button.types"
import type { ServerResponse } from "@/features/global/types/action-wrapper.types"

import type * as DialogPrimitive from "@radix-ui/react-dialog"

export type DialogResponsiveVariant = "default" | "drawer-mobile"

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
    /**
     * What happens when the dialog is taller than the screen:
     * - "content" (default): the content scrolls and the header and the footer stay in view. Needs the
     *   content's own padding (p-6); a dialog with another one declares `--dialog-bleed` (and `--dialog-gutter`).
     * - "own": the dialog is a flex column that never outgrows the screen and the caller's own
     *   body scrolls (`flex-1 min-h-0 overflow-y-auto`), with the header and the footer outside of it.
     * Inside the public store nothing is added (it keeps its own classes).
     */
    scroll?: "content" | "own"
}

export type DialogHeaderProps = React.HTMLAttributes<HTMLDivElement>
export interface DialogFooterProps extends React.HTMLAttributes<HTMLDivElement> {
    /**
     * "actions" (default) is the shared footer (agent-os/audits/dialog-footers.md): a line on top, the
     * buttons (children) on the right on desktop and in one row that shares the width on a phone.
     * "legacy" is the old stacked shadcn footer, kept only for the public store's checkout
     * confirmation (features/storefront is not touched). Do not use it anywhere else.
     */
    layout?: "legacy" | "actions"
    /** Only with layout="actions": what goes on the left (Clear filters, a preview, Delete option...). On a phone it takes its own row above the buttons. */
    start?: React.ReactNode
    /** Only with layout="actions": the line on top of the footer (default true). */
    separator?: boolean
    /**
     * Only with layout="actions": the line reaches the dialog's edges even when the footer is nested
     * (default true). false for a footer inside a wrapper with its own side padding, or in a dialog
     * whose content has no padding (p-0), where the negative margins would overflow.
     */
    bleed?: boolean
}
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

export interface DialogFormFooterProps {
    /** The submit action: its icon and default text (default "save"). */
    submit?: "save" | "create" | "confirm"
    /** Overrides the submit text ("Registrar pago", "Invitar"...); the icon stays. */
    submitLabel?: string
    /** Red submit for actions that delete or void; outline only for a brand-colored submit (default: the action's own variant). */
    submitVariant?: "default" | "destructive" | "outline"
    /** Extra classes for the submit button only (brand colors, e.g. the Mercado Pago refund). Never layout. */
    submitClassName?: string
    /** Without it the submit button is type="submit" and sends the surrounding form. */
    onSubmit?: () => void
    submitDisabled?: boolean
    /** Without it Cancel closes the dialog. Pass it when cancelling must also clean something up. */
    onCancel?: () => void
    cancelLabel?: string
    /** While saving: the submit shows its spinner and both buttons are disabled. */
    isPending?: boolean
    /** Left side of the footer (a hint, a secondary action). */
    start?: React.ReactNode
    /** id of a <form> outside the footer that the submit sends (the button's `form` attribute). */
    submitForm?: string
    /** See DialogFooterProps.bleed: false when the footer sits inside a padded or scrolling wrapper. */
    bleed?: boolean
    className?: string
}

export interface ConfirmDialogProps {
    open: boolean
    onOpenChange: (open: boolean) => void
    title: string
    description?: string
    confirmLabel?: string
    cancelLabel?: string
    variant?: "default" | "destructive"
    /** Icon of the confirm button: "delete" (trash) for deleting or discarding something; default a check. */
    confirmAction?: Extract<ActionKind, "confirm" | "delete">
    isPending?: boolean
    onConfirm: () => void
    /** Optional content between the description and the footer (e.g. a reason field). */
    children?: React.ReactNode
}

export interface ReasonDialogProps {
    open: boolean
    onOpenChange: (open: boolean) => void
    /** Only for a dialog opened from inside a drawer that is not detected on its own (see `DialogProps.nested`). */
    nested?: boolean
    title: string
    description?: React.ReactNode
    reasonLabel: string
    reasonPlaceholder?: string
    /** The reason must be filled in (default true). Without it the submit goes with an empty reason. */
    required?: boolean
    /** Limit of the field (and of the text it accepts). */
    maxLength?: number
    /**
     * Yup schema of the form: an object with a `reason` string. It brings the rules and messages of the
     * action (limits, "required"); without it, `required` / `maxLength` build a plain one.
     */
    schema?: import("yup").AnyObjectSchema
    submitLabel: string
    cancelLabel?: string
    /** Red confirm button, for voiding or cancelling something. */
    destructive?: boolean
    /** Toast text when the action answers without a message of its own. */
    successMessage?: string
    /** Sends the (trimmed) reason. A `hasError` answer shows its message as a toast and keeps the dialog open. */
    onSubmit: (reason: string) => Promise<ServerResponse<unknown>>
    /** Runs after a successful answer, right before the dialog closes. */
    onSuccess?: () => void
    /** Content above the field (a notice, a summary). */
    children?: React.ReactNode
}
