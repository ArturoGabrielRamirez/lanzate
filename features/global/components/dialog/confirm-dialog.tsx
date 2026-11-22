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
import type { ActionKind } from "@/features/global/types/action-button.types";

import type { ReactNode } from "react";

interface ConfirmDialogProps {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  title: string;
  description?: string;
  confirmLabel?: string;
  cancelLabel?: string;
  variant?: "default" | "destructive";
  /** Icon of the confirm button: "delete" (trash) for deleting or discarding something; default a check. */
  confirmAction?: Extract<ActionKind, "confirm" | "delete">;
  isPending?: boolean;
  onConfirm: () => void;
  /** Optional content between the description and the footer (e.g. a reason field). */
  children?: ReactNode;
}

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
        <DialogFooter layout="actions">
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
