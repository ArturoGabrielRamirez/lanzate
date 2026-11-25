"use client";

import { yupResolver } from "@hookform/resolvers/yup";
import { useMemo } from "react";
import * as yup from "yup";

import {
  Dialog,
  DialogBody,
  DialogContent,
  DialogDescription,
  DialogHeader,
  DialogTitle,
} from "@/features/global/components/dialog/dialog";
import { Form, InputField } from "@/features/global/components/form";
import type { ReasonDialogProps } from "@/features/global/types/dialog.types";

import type { Resolver } from "react-hook-form";

type ReasonFormValues = { reason: string };

/**
 * Dialog that asks for a reason and sends it ("Anular", "Cancelar", "Deshacer"...): title,
 * description, an optional notice (`children`), a textarea and the shared footer [Cancel] [Confirm].
 * Built on the global `Form`, so the loading / success / error toasts and the pending state come
 * from there; a successful answer closes it. Use `Dialog` + `Form` directly for a dialog that asks
 * for anything else than a reason (an email, several fields).
 */
export function ReasonDialog({
  open,
  onOpenChange,
  nested,
  title,
  icon,
  description,
  reasonLabel,
  reasonPlaceholder = "",
  required = true,
  maxLength,
  schema,
  submitLabel,
  cancelLabel,
  destructive = false,
  successMessage,
  onSubmit,
  onSuccess,
  children,
}: ReasonDialogProps) {
  const resolver = useMemo(() => {
    const built =
      schema ??
      yup.object({
        reason: (() => {
          const base = yup.string().trim();
          const limited = maxLength ? base.max(maxLength) : base;
          return required ? limited.required("errors.required") : limited.default("");
        })(),
      });
    return yupResolver(built) as unknown as Resolver<ReasonFormValues>;
  }, [schema, required, maxLength]);

  return (
    <Dialog responsive="drawer-mobile" open={open} onOpenChange={onOpenChange} nested={nested}>
      <DialogContent size="sm">
        <DialogHeader>
          <DialogTitle className={icon ? "flex items-center gap-2" : undefined}>
            {icon}
            {title}
          </DialogTitle>
          {description && <DialogDescription>{description}</DialogDescription>}
        </DialogHeader>
        <DialogBody>
          <Form<ReasonFormValues>
            resolver={resolver}
            defaultValues={{ reason: "" }}
            formAction={(values) => onSubmit(values.reason.trim())}
            onSuccess={() => {
              onSuccess?.();
              onOpenChange(false);
            }}
            successMessage={successMessage}
            contentButton={submitLabel}
            cancelLabel={cancelLabel}
            footer="dialog"
            submitAction="confirm"
            submitButtonVariant={destructive ? "destructive" : undefined}
          >
            {children}
            <InputField
              name="reason"
              label={reasonLabel}
              placeholder={reasonPlaceholder}
              as="textarea"
              rows={3}
              maxLength={maxLength}
              isRequired={required}
              autoFocus
            />
          </Form>
        </DialogBody>
      </DialogContent>
    </Dialog>
  );
}
