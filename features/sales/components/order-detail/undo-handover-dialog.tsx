"use client";

import { RotateCcw } from "lucide-react";
import { useTranslations } from "next-intl";

import { ReasonDialog } from "@/features/global/components/dialog/reason-dialog";
import { undoOrderHandoverAction } from "@/features/sales/actions/undo-order-handover.action";
import { undoOrderHandoverSchema } from "@/features/sales/schemas/order-management.schema";
import type { UndoHandoverDialogProps } from "@/features/sales/types";
import { useRouter } from "@/i18n/navigation";

/**
 * "Deshacer retiro/entrega" (M29 resto): only an owner or someone with
 * can_process_refunds or can_manage_store, within 48h of the handover.
 * The reason is mandatory — it's what shows up in the order's history.
 */
export function UndoHandoverDialog({ orderId, fulfillmentId, open, onOpenChange }: UndoHandoverDialogProps) {
  const t = useTranslations("orders.detail.undoHandover");
  const router = useRouter();

  return (
    <ReasonDialog
      open={open}
      onOpenChange={onOpenChange}
      icon={<RotateCcw className="h-5 w-5 text-primary" />}
      title={t("confirmTitle")}
      description={t("confirmDescription")}
      reasonLabel={t("reasonLabel")}
      schema={undoOrderHandoverSchema}
      submitLabel={t("confirm")}
      destructive
      onSubmit={(reason) => undoOrderHandoverAction({ orderId, fulfillmentId, reason })}
      onSuccess={() => router.refresh()}
    />
  );
}
