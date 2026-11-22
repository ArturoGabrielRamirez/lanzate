"use client";

import { yupResolver } from "@hookform/resolvers/yup";
import { RotateCcw } from "lucide-react";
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
import { undoOrderHandoverAction } from "@/features/sales/actions/undo-order-handover.action";
import { undoOrderHandoverSchema } from "@/features/sales/schemas/order-management.schema";
import type { UndoOrderHandoverFormValues } from "@/features/sales/types/order-management.types";
import { useRouter } from "@/i18n/navigation";

import type { Resolver } from "react-hook-form";

export interface UndoHandoverDialogProps {
  orderId: string;
  fulfillmentId: string;
  open: boolean;
  onOpenChange: (open: boolean) => void;
}

/**
 * "Deshacer retiro/entrega" (M29 resto): only an owner or someone with
 * can_process_refunds or can_manage_store, within 48h of the handover.
 * The reason is mandatory — it's what shows up in the order's history.
 */
export function UndoHandoverDialog({ orderId, fulfillmentId, open, onOpenChange }: UndoHandoverDialogProps) {
  const t = useTranslations("orders.detail.undoHandover");
  const router = useRouter();

  return (
    <Dialog responsive="drawer-mobile" open={open} onOpenChange={onOpenChange}>
      <DialogContent size="sm">
        <DialogHeader>
          <DialogTitle className="flex items-center gap-2">
            <RotateCcw className="h-5 w-5 text-primary" />
            {t("confirmTitle")}
          </DialogTitle>
          <DialogDescription>{t("confirmDescription")}</DialogDescription>
        </DialogHeader>
        <DialogBody>

          <Form<UndoOrderHandoverFormValues>
            resolver={yupResolver(undoOrderHandoverSchema) as Resolver<UndoOrderHandoverFormValues>}
            formAction={async (data) =>
              undoOrderHandoverAction({ orderId, fulfillmentId, reason: data.reason })
            }
            onSuccess={() => {
              router.refresh();
              onOpenChange(false);
            }}
            contentButton={t("confirm")}
            footer="dialog"
            submitAction="confirm"
            submitButtonVariant="destructive"
          >
            <div className="py-4">
              <InputField name="reason" label={t("reasonLabel")} placeholder="" as="textarea" rows={3} isRequired autoFocus />
            </div>
          </Form>
        </DialogBody>
      </DialogContent>
    </Dialog>
  );
}
