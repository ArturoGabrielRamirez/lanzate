"use client";

import { Undo2 } from "lucide-react";
import { useTranslations } from "next-intl";

import { ReasonDialog } from "@/features/global/components/dialog/reason-dialog";
import { updateOrderFulfillmentAction } from "@/features/sales/actions/update-order-fulfillment.action";
import { returnToStoreSchema } from "@/features/sales/schemas/order-management.schema";
import type { ReturnToStoreDialogProps } from "@/features/sales/types";
import { useRouter } from "@/i18n/navigation";

/** "Volvió al local" (M29 resto): a delivery in transit goes back to waiting for a courier. */
export function ReturnToStoreDialog({ orderId, fulfillmentId, open, onOpenChange }: ReturnToStoreDialogProps) {
  const t = useTranslations("orders.detail.returnToStore");
  const router = useRouter();

  return (
    <ReasonDialog
      open={open}
      onOpenChange={onOpenChange}
      icon={<Undo2 className="h-5 w-5 text-primary" />}
      title={t("button")}
      description={t("confirmDescription")}
      reasonLabel={t("reasonLabel")}
      required={false}
      schema={returnToStoreSchema}
      submitLabel={t("confirm")}
      onSubmit={(reason) =>
        updateOrderFulfillmentAction(orderId, {
          fulfillmentId,
          deliveryStatus: "AWAITING_COURIER",
          reason: reason || undefined,
        })
      }
      onSuccess={() => router.refresh()}
    />
  );
}
