"use client";

import { CheckCircle2, PackageCheck, RotateCcw, ShieldOff, Unlock, Truck, UserCheck } from "lucide-react";
import { useTranslations } from "next-intl";
import { useEffect, useState, useTransition } from "react";
import { toast } from "sonner";

import { Button } from "@/features/global/components/button/button";
import { ConfirmDialog } from "@/features/global/components/dialog/confirm-dialog";
import { InlineShortcut } from "@/features/global/components/keyboard-shortcuts/shortcut-hint";
import { safeTranslate, translateMessageKey } from "@/features/global/utils/translate-message-key";
import { updateOrderFulfillmentAction } from "@/features/sales/actions/update-order-fulfillment.action";
import { DispatchDialog } from "@/features/sales/components/order-detail/dispatch-dialog";
import { ORDER_ERROR_MESSAGES } from "@/features/sales/constants/messages";
import type { FulfillmentActionButtonsProps } from "@/features/sales/types/order-detail.types";
import type { UpdateOrderFulfillmentActionInput } from "@/features/sales/types/order-management.types";

/**
 * Fulfillment Action Buttons (Smart Logic)
 *
 * Determines the next best action for a fulfillment based on its current type and status.
 */
export function FulfillmentActionButtons({
  orderId,
  fulfillment,
}: FulfillmentActionButtonsProps) {
  const t = useTranslations("orders");
  const tGlobal = useTranslations();
  const [isPending, startTransition] = useTransition();
  const [pendingAction, setPendingAction] = useState<string | null>(null);
  const [dispatchOpen, setDispatchOpen] = useState(false);
  const [revokeOpen, setRevokeOpen] = useState(false);

  useEffect(() => {
    const handler = () => setDispatchOpen(true)
    document.addEventListener('order-detail:dispatch', handler)
    return () => document.removeEventListener('order-detail:dispatch', handler)
  }, [])

  const unexpectedError = safeTranslate(tGlobal, 'global.errors.unexpected', 'Ocurrió un error inesperado');

  // Handing over an order with expired units nobody confirmed (M10): ask, then repeat it confirmed
  const [handoverPrompt, setHandoverPrompt] = useState<{
    actionId: string;
    update: Omit<UpdateOrderFulfillmentActionInput, 'fulfillmentId'>;
    successKey: string;
    products: string;
  } | null>(null);

  const handleUpdate = (
    actionId: string,
    update: Omit<UpdateOrderFulfillmentActionInput, 'fulfillmentId'>,
    successKey: string,
  ) => {
    setPendingAction(actionId);
    const toastId = toast.loading(safeTranslate(tGlobal, 'global.loading', 'Cargando...'));
    startTransition(async () => {
      try {
        const result = await updateOrderFulfillmentAction(orderId, {
          fulfillmentId: fulfillment.id,
          ...update,
        });
        if (result.hasError && result.message === ORDER_ERROR_MESSAGES.EXPIRED_HANDOVER_CONFIRMATION_REQUIRED) {
          toast.dismiss(toastId);
          setHandoverPrompt({ actionId, update, successKey, products: String(result.messageValues?.products ?? '') });
        } else if (result.hasError) {
          toast.error(translateMessageKey(result.message, tGlobal, unexpectedError), { id: toastId });
        } else {
          toast.success(t(successKey as Parameters<typeof t>[0]), { id: toastId });
        }
      } catch {
        toast.error(unexpectedError, { id: toastId });
      } finally {
        setPendingAction(null);
      }
    });
  };

  const isActionPending = (actionId: string) => isPending && pendingAction === actionId;

  const handoverDialog = (
    <ConfirmDialog
      open={handoverPrompt !== null}
      onOpenChange={(open) => { if (!open) setHandoverPrompt(null); }}
      title={t("detail.expiredHandover.title")}
      description={t("detail.expiredHandover.description", { products: handoverPrompt?.products ?? "" })}
      confirmLabel={t("detail.expiredHandover.confirm")}
      onConfirm={() => {
        const prompt = handoverPrompt;
        setHandoverPrompt(null);
        if (prompt) handleUpdate(prompt.actionId, { ...prompt.update, confirmExpiredHandover: true }, prompt.successKey);
      }}
    />
  );

  // 1. PICKUP Flow
  if (fulfillment.type === "PICKUP") {
    if (fulfillment.pickupStatus === "READY_FOR_PICKUP") {
      return (
        <div className="flex flex-wrap gap-2">
          <Button
            size="sm"
            startIcon={<CheckCircle2 className="h-4 w-4" />}
            onClick={() => handleUpdate('markPickedUp', { status: "COMPLETED", pickupStatus: "PICKED_UP" }, 'detail.actions.markPickedUpSuccess')}
            isLoading={isActionPending('markPickedUp')}
            disabled={isPending}
          >
            {t("detail.actions.markPickedUp")}
          </Button>
          <Button
            variant="outline"
            size="sm"
            startIcon={<RotateCcw className="h-4 w-4" />}
            onClick={() => handleUpdate('notReady', { status: "IN_PROGRESS", pickupStatus: "IN_PREPARATION" }, 'detail.actions.notReadySuccess')}
            isLoading={isActionPending('notReady')}
            disabled={isPending}
          >
            {t("detail.actions.notReadyYet")}
          </Button>
          {handoverDialog}
        </div>
      );
    }

    if (fulfillment.status === "PENDING" || fulfillment.status === "IN_PROGRESS") {
      return (
        <div className="flex flex-wrap gap-2">
          <Button
            size="sm"
            startIcon={<PackageCheck className="h-4 w-4" />}
            onClick={() => handleUpdate('markReady', { status: "IN_PROGRESS", pickupStatus: "READY_FOR_PICKUP" }, 'detail.actions.markReadySuccess')}
            isLoading={isActionPending('markReady')}
            disabled={isPending}
          >
            {t("detail.actions.markReady")}
          </Button>
          <Button
            variant="outline"
            size="sm"
            startIcon={<UserCheck className="h-4 w-4" />}
            onClick={() => handleUpdate('directPickUp', { status: "COMPLETED", pickupStatus: "PICKED_UP" }, 'detail.actions.directPickUpSuccess')}
            isLoading={isActionPending('directPickUp')}
            disabled={isPending}
          >
            {t("detail.actions.directPickUp")}
          </Button>
          {handoverDialog}
        </div>
      );
    }
  }

  // 2. DELIVERY Flow
  if (fulfillment.type === "DELIVERY") {
    if (fulfillment.status === "PENDING" || fulfillment.status === "AWAITING_STOCK") {
      return (
        <>
          <Button
            size="sm"
            onClick={() => setDispatchOpen(true)}
            disabled={isPending}
            className="gap-2"
          >
            <Truck className="h-4 w-4" />
            {t("detail.actions.dispatch")}
            <InlineShortcut keys={['E']} />
          </Button>
          <DispatchDialog
            orderId={orderId}
            fulfillmentId={fulfillment.id}
            open={dispatchOpen}
            onOpenChange={setDispatchOpen}
          />
        </>
      );
    }

    if (fulfillment.deliveryStatus === "IN_TRANSIT") {
      return (
        <>
        <Button
          size="sm"
          onClick={() => handleUpdate('markDelivered', { status: "COMPLETED", deliveryStatus: "DELIVERED" }, 'detail.actions.markDeliveredSuccess')}
          isLoading={isActionPending('markDelivered')}
          disabled={isPending}
          className="gap-2"
        >
          <CheckCircle2 className="h-4 w-4" />
          {t("detail.actions.markDelivered")}
        </Button>
        {handoverDialog}
        </>
      );
    }
  }

  // 3. DIGITAL Flow
  if (fulfillment.type === "DIGITAL") {
    // Terminal states — no actions
    if (
      fulfillment.digitalStatus === "EXPIRED" ||
      fulfillment.digitalStatus === "REVOKED" ||
      fulfillment.status === "COMPLETED" ||
      fulfillment.status === "CANCELLED"
    ) {
      return null;
    }

    if (fulfillment.digitalStatus === "PENDING") {
      return (
        <Button
          size="sm"
          startIcon={<Unlock className="h-4 w-4" />}
          onClick={() =>
            handleUpdate(
              'makeAvailable',
              { digitalStatus: "AVAILABLE", status: "IN_PROGRESS" },
              'detail.actions.makeAvailableSuccess',
            )
          }
          isLoading={isActionPending('makeAvailable')}
          disabled={isPending}
        >
          {t("detail.actions.makeAvailable")}
        </Button>
      );
    }

    if (fulfillment.digitalStatus === "AVAILABLE" || fulfillment.digitalStatus === "DELIVERED") {
      return (
        <>
          <Button
            variant="destructive"
            size="sm"
            startIcon={<ShieldOff className="h-4 w-4" />}
            onClick={() => setRevokeOpen(true)}
            disabled={isPending}
          >
            {t("detail.actions.revokeAccess")}
          </Button>
          <ConfirmDialog
            open={revokeOpen}
            onOpenChange={setRevokeOpen}
            title={t("detail.actions.revokeAccessTitle")}
            description={t("detail.actions.revokeAccessDescription")}
            confirmLabel={t("detail.actions.revokeAccess")}
            variant="destructive"
            isPending={isPending}
            onConfirm={() =>
              handleUpdate(
                'revokeAccess',
                { digitalStatus: "REVOKED", status: "CANCELLED" },
                'detail.actions.revokeAccessSuccess',
              )
            }
          />
        </>
      );
    }
  }

  // Fallback / Completed
  return null;
}
