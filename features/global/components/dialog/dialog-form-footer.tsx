"use client";

import { ActionButton } from "@/features/global/components/button/action-button";
import { CancelButton } from "@/features/global/components/button/cancel-button";
import { DialogFooter } from "@/features/global/components/dialog/dialog";
import type { DialogFormFooterProps } from "@/features/global/types/dialog.types";

/**
 * Footer of a one-step form in a dialog (type B in agent-os/audits/dialog-footers.md):
 * [Cancel] [Save | Create | Confirm]. Cancel closes the dialog unless onCancel is passed; the
 * submit sends the surrounding form unless onSubmit is passed.
 */
export function DialogFormFooter({
    submit = "save",
    submitLabel,
    submitVariant,
    submitClassName,
    onSubmit,
    submitDisabled = false,
    onCancel,
    cancelLabel,
    isPending = false,
    start,
    submitForm,
    bleed,
    className,
}: DialogFormFooterProps) {
    return (
        <DialogFooter layout="actions" start={start} bleed={bleed} className={className}>
            <CancelButton onClick={onCancel} label={cancelLabel} disabled={isPending} />
            <ActionButton
                action={submit}
                label={submitLabel}
                variant={submitVariant}
                className={submitClassName}
                onClick={onSubmit}
                form={submitForm}
                disabled={submitDisabled || isPending}
                isLoading={isPending || undefined}
            />
        </DialogFooter>
    );
}
