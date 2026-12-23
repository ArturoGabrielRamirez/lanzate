"use client";

import { ActionButton } from "@/features/global/components/button/action-button";
import { CancelButton } from "@/features/global/components/button/cancel-button";
import {
  Dialog,
  DialogBody,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from "@/features/global/components/dialog/dialog";
import type { ConfirmDialogProps } from "@/features/global/types/dialog.types";

/**
 * "Are you sure?" dialog (type A in agent-os/audits/dialog-footers.md): title, description, an
 * optional field, and the shared footer [Cancel] [Confirm] (red with variant="destructive").
 */
export function ConfirmDialog({
  open,
  onOpenChange,
  title,
  description,
  confirmLabel,
  cancelLabel,
  variant = "default",
  confirmAction = "confirm",
  isPending = false,
  onConfirm,
  children,
}: ConfirmDialogProps) {
  return (
    <Dialog responsive="drawer-mobile" open={open} onOpenChange={onOpenChange}>
      <DialogContent size="sm">
        <DialogHeader>
          <DialogTitle>{title}</DialogTitle>
          {description && (
            <DialogDescription>{description}</DialogDescription>
          )}
        </DialogHeader>
        {children && <DialogBody>{children}</DialogBody>}
        <DialogFooter>
          <CancelButton
            onClick={() => onOpenChange(false)}
            disabled={isPending}
            label={cancelLabel}
          />
          <ActionButton
            action={confirmAction}
            variant={variant}
            onClick={onConfirm}
            disabled={isPending}
            isLoading={isPending}
            label={confirmLabel}
          />
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
}
