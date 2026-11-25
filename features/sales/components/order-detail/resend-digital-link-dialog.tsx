"use client";

import { yupResolver } from "@hookform/resolvers/yup";
import { Mail } from "lucide-react";
import { useTranslations } from "next-intl";

import {
  Dialog,
  DialogBody,
  DialogContent,
  DialogDescription,
  DialogHeader,
  DialogTitle,
} from "@/features/global/components/dialog/dialog";
import { Form, InputField } from "@/features/global/components/form";
import { resendDigitalLinkAction } from "@/features/sales/actions/resend-digital-link.action";
import { resendDigitalLinkSchema } from "@/features/sales/schemas/order-management.schema";
import type { ResendDigitalLinkDialogProps } from "@/features/sales/types/order-detail.types";
import type { ResendDigitalLinkActionInput } from "@/features/sales/types/order-management.types";

import type { Resolver } from "react-hook-form";

/**
 * "Reenviar link" (sales-digital-delivery-plan.md, fase 6): the order's email,
 * editable, and every live download goes out again to it.
 */
export function ResendDigitalLinkDialog({ orderId, customerEmail, open, onOpenChange }: ResendDigitalLinkDialogProps) {
  const t = useTranslations("orders.detail.digital");

  return (
    <Dialog responsive="drawer-mobile" open={open} onOpenChange={onOpenChange}>
      <DialogContent size="sm">
        <DialogHeader>
          <DialogTitle className="flex items-center gap-2">
            <Mail className="h-5 w-5 text-primary" />
            {t("resendTitle")}
          </DialogTitle>
          <DialogDescription>{t("resendDescription")}</DialogDescription>
        </DialogHeader>
        <DialogBody>

          <Form<ResendDigitalLinkActionInput>
            resolver={yupResolver(resendDigitalLinkSchema) as Resolver<ResendDigitalLinkActionInput>}
            defaultValues={{ email: customerEmail ?? "" }}
            formAction={(data) => resendDigitalLinkAction(orderId, { email: data.email })}
            onSuccess={() => onOpenChange(false)}
            contentButton={t("send")}
            footer="dialog"
            submitAction="confirm"
          >
            <div className="space-y-4 py-4">
              <InputField name="email" type="email" label={t("emailLabel")} placeholder="cliente@ejemplo.com" isRequired autoFocus />
            </div>
          </Form>
        </DialogBody>
      </DialogContent>
    </Dialog>
  );
}
