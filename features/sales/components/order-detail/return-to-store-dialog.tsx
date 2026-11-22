"use client";

import { yupResolver } from "@hookform/resolvers/yup";
import { Undo2 } from "lucide-react";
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
import { updateOrderFulfillmentAction } from "@/features/sales/actions/update-order-fulfillment.action";
import { returnToStoreSchema } from "@/features/sales/schemas/order-management.schema";
import type { ReturnToStoreFormValues } from "@/features/sales/types/order-management.types";
import { useRouter } from "@/i18n/navigation";

import type { Resolver } from "react-hook-form";

export interface ReturnToStoreDialogProps {
  orderId: string;
  fulfillmentId: string;
  open: boolean;
  onOpenChange: (open: boolean) => void;
}

/** "Volvió al local" (M29 resto): a delivery in transit goes back to waiting for a courier. */
export function ReturnToStoreDialog({ orderId, fulfillmentId, open, onOpenChange }: ReturnToStoreDialogProps) {
  const t = useTranslations("orders.detail.returnToStore");
  const router = useRouter();

  return (
    <Dialog responsive="drawer-mobile" open={open} onOpenChange={onOpenChange}>
      <DialogContent size="sm">
        <DialogHeader>
          <DialogTitle className="flex items-center gap-2">
            <Undo2 className="h-5 w-5 text-primary" />
            {t("button")}
          </DialogTitle>
          <DialogDescription>{t("confirmDescription")}</DialogDescription>
        </DialogHeader>
        <DialogBody>

          <Form<ReturnToStoreFormValues>
            resolver={yupResolver(returnToStoreSchema) as Resolver<ReturnToStoreFormValues>}
            formAction={async (data) =>
              updateOrderFulfillmentAction(orderId, {
                fulfillmentId,
                deliveryStatus: "AWAITING_COURIER",
                reason: data.reason,
              })
            }
            onSuccess={() => {
              router.refresh();
              onOpenChange(false);
            }}
            contentButton={t("confirm")}
            footer="dialog"
            submitAction="confirm"
          >
            <div className="py-4">
              <InputField name="reason" label={t("reasonLabel")} placeholder="" as="textarea" rows={3} autoFocus />
            </div>
          </Form>
        </DialogBody>
      </DialogContent>
    </Dialog>
  );
}
