"use client";

import { CheckCircle2, PackageCheck, RotateCcw, ShieldOff, Undo2, Unlock, Truck, UserCheck } from "lucide-react";
import { useTranslations } from "next-intl";
import { useEffect, useState, useTransition } from "react";
import { toast } from "sonner";

import { Button } from "@/features/global/components/button/button";
import { ConfirmDialog } from "@/features/global/components/dialog/confirm-dialog";
import { InlineShortcut } from "@/features/global/components/keyboard-shortcuts/shortcut-hint";
import { formatCurrency } from "@/features/global/utils/format-currency";
import { safeTranslate, translateMessageKey } from "@/features/global/utils/translate-message-key";
import { revokeDigitalAccessAction } from "@/features/sales/actions/revoke-digital-access.action";
import { updateOrderFulfillmentAction } from "@/features/sales/actions/update-order-fulfillment.action";
import { DispatchDialog } from "@/features/sales/components/order-detail/dispatch-dialog";
import { ReturnToStoreDialog } from "@/features/sales/components/order-detail/return-to-store-dialog";
import { UndoHandoverDialog } from "@/features/sales/components/order-detail/undo-handover-dialog";
import type { FulfillmentActionButtonsProps, HandoverPrompt } from "@/features/sales/types/order-detail.types";
import type { UpdateOrderFulfillmentActionInput } from "@/features/sales/types/order-management.types";
import { confirmHandoverPrompt, getHandoverPrompt } from "@/features/sales/utils/handover-prompt";

/**
 * Fulfillment Action Buttons (Smart Logic)
 *
 * Determines the next best action for a fulfillment based on its current type and status.
 */
export function FulfillmentActionButtons({
  orderId,
  fulfillment,
  canUndoHandover,
  listenDispatchShortcut = true,
}: FulfillmentActionButtonsProps) {
  const t = useTranslations("orders");
  const tGlobal = useTranslations();
  const [isPending, startTransition] = useTransition();
  const [pendingAction, setPendingAction] = useState<string | null>(null);
  const [dispatchOpen, setDispatchOpen] = useState(false);
  const [revokeOpen, setRevokeOpen] = useState(false);
  const [returnToStoreOpen, setReturnToStoreOpen] = useState(false);
  const [undoHandoverOpen, setUndoHandoverOpen] = useState(false);

  useEffect(() => {
    if (!listenDispatchShortcut) return
    const handler = () => setDispatchOpen(true)
    document.addEventListener('order-detail:dispatch', handler)
    return () => document.removeEventListener('order-detail:dispatch', handler)
  }, [listenDispatchShortcut])

  const unexpectedError = safeTranslate(tGlobal, 'global.errors.unexpected', 'Ocurrió un error inesperado');

  // Handing over an order with expired units nobody confirmed (M10) or not
  // charged yet (D7, also "making a digital product available" per D9): ask,
  // then repeat it with the answers given so far
  const [handoverPrompt, setHandoverPrompt] = useState<{
    actionId: string;
    update: Omit<UpdateOrderFulfillmentActionInput, 'fulfillmentId'>;
    successKey: string;
    prompt: HandoverPrompt;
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
        const prompt = getHandoverPrompt(result);
        if (prompt) {
          toast.dismiss(toastId);
          setHandoverPrompt({ actionId, update, successKey, prompt });
        } else if (result.hasError) {
          toast.error(translateMessageKey(result.message, tGlobal, unexpectedError, result.messageValues), { id: toastId });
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

  // "Revocar acceso" (M29 resto, opción b): doesn't go through
  // updateOrderFulfillmentAction — making a digital fulfillment available is
  // its terminal step, so it has its own action/service, same reason
  // undoHandoverDialog doesn't use handleUpdate either.
  const handleRevoke = () => {
    setPendingAction('revokeAccess');
    const toastId = toast.loading(safeTranslate(tGlobal, 'global.loading', 'Cargando...'));
    startTransition(async () => {
      try {
        const result = await revokeDigitalAccessAction(orderId, { fulfillmentId: fulfillment.id });
        if (result.hasError) {
          toast.error(translateMessageKey(result.message, tGlobal, unexpectedError, result.messageValues), { id: toastId });
        } else {
          toast.success(t('detail.actions.revokeAccessSuccess'), { id: toastId });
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
      title={handoverPrompt?.prompt.kind === "unpaid" ? t("detail.unpaidHandover.title") : t("detail.expiredHandover.title")}
      description={
        handoverPrompt?.prompt.kind === "unpaid"
          ? t("detail.unpaidHandover.description", {
              step: handoverPrompt.prompt.step,
              amount: formatCurrency(handoverPrompt.prompt.amount),
            })
          : t("detail.expiredHandover.description", {
              products: handoverPrompt?.prompt.kind === "expired" ? handoverPrompt.prompt.products : "",
            })
      }
      confirmLabel={handoverPrompt?.prompt.kind === "unpaid" ? t("detail.unpaidHandover.confirm") : t("detail.expiredHandover.confirm")}
      onConfirm={() => {
        const pending = handoverPrompt;
        setHandoverPrompt(null);
        if (pending) {
          handleUpdate(pending.actionId, { ...pending.update, ...confirmHandoverPrompt(pending.prompt, pending.update) }, pending.successKey);
        }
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
            onClick={() => handleUpdate('markPickedUp', { pickupStatus: "PICKED_UP" }, 'detail.actions.markPickedUpSuccess')}
            isLoading={isActionPending('markPickedUp')}
            disabled={isPending}
          >
            {t("detail.actions.markPickedUp")}
          </Button>
          <Button
            variant="outline"
            size="sm"
            startIcon={<RotateCcw className="h-4 w-4" />}
            onClick={() => handleUpdate('notReady', { pickupStatus: "IN_PREPARATION" }, 'detail.actions.notReadySuccess')}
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
            onClick={() => handleUpdate('markReady', { pickupStatus: "READY_FOR_PICKUP" }, 'detail.actions.markReadySuccess')}
            isLoading={isActionPending('markReady')}
            disabled={isPending}
          >
            {t("detail.actions.markReady")}
          </Button>
          <Button
            variant="outline"
            size="sm"
            startIcon={<UserCheck className="h-4 w-4" />}
            onClick={() => handleUpdate('directPickUp', { pickupStatus: "PICKED_UP" }, 'detail.actions.directPickUpSuccess')}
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
    // AWAITING_STOCK isn't dispatched by hand: it moves on once it's paid (M29)
    if (fulfillment.status === "PENDING") {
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
          onClick={() => handleUpdate('markDelivered', { deliveryStatus: "DELIVERED" }, 'detail.actions.markDeliveredSuccess')}
          isLoading={isActionPending('markDelivered')}
          disabled={isPending}
          className="gap-2"
        >
          <CheckCircle2 className="h-4 w-4" />
          {t("detail.actions.markDelivered")}
        </Button>
        <Button
          variant="outline"
          size="sm"
          startIcon={<Undo2 className="h-4 w-4" />}
          onClick={() => setReturnToStoreOpen(true)}
          disabled={isPending}
        >
          {t("detail.returnToStore.button")}
        </Button>
        <ReturnToStoreDialog
          orderId={orderId}
          fulfillmentId={fulfillment.id}
          open={returnToStoreOpen}
          onOpenChange={setReturnToStoreOpen}
        />
        {handoverDialog}
        </>
      );
    }
  }

  // 2b. Handed over (picked up/delivered), but owner/admin can undo it within
  // 48h (M29 resto) — not for DIGITAL: its terminal states have no undo
  if (fulfillment.status === "COMPLETED" && fulfillment.type !== "DIGITAL") {
    if (!canUndoHandover) return null;
    return (
      <>
        <Button
          variant="outline"
          size="sm"
          startIcon={<RotateCcw className="h-4 w-4" />}
          onClick={() => setUndoHandoverOpen(true)}
          disabled={isPending}
        >
          {t("detail.undoHandover.button")}
        </Button>
        <UndoHandoverDialog
          orderId={orderId}
          fulfillmentId={fulfillment.id}
          open={undoHandoverOpen}
          onOpenChange={setUndoHandoverOpen}
        />
      </>
    );
  }

  // 3. DIGITAL Flow
  if (fulfillment.type === "DIGITAL") {
    // Terminal states — no actions. Unlike every other type, DIGITAL's
    // COMPLETED is NOT terminal-without-actions: it's "available", and
    // "Revocar acceso" acts on exactly that state (M29 resto, opción b).
    if (
      fulfillment.digitalStatus === "EXPIRED" ||
      fulfillment.digitalStatus === "REVOKED" ||
      fulfillment.status === "CANCELLED"
    ) {
      return null;
    }

    if (fulfillment.digitalStatus === "PENDING") {
      return (
        <>
          <Button
            size="sm"
            startIcon={<Unlock className="h-4 w-4" />}
            onClick={() =>
              handleUpdate(
                'makeAvailable',
                { digitalStatus: "AVAILABLE" },
                'detail.actions.makeAvailableSuccess',
              )
            }
            isLoading={isActionPending('makeAvailable')}
            disabled={isPending}
          >
            {t("detail.actions.makeAvailable")}
          </Button>
          {handoverDialog}
        </>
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
            onConfirm={handleRevoke}
          />
        </>
      );
    }
  }

  // Fallback / Completed
  return null;
}
