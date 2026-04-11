"use client";

import { CheckCircle2, PackageCheck, Truck } from "lucide-react";
import { useTranslations } from "next-intl";
import { useState } from "react";

import { Button } from "@/features/global/components/button/button";
import { updateOrderFulfillmentAction } from "@/features/sales/actions/update-order-fulfillment.action";
import { DispatchDialog } from "@/features/sales/components/order-detail/dispatch-dialog";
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
  const [dispatchOpen, setDispatchOpen] = useState(false);

  const handleUpdate = async (update: Omit<UpdateOrderFulfillmentActionInput, 'fulfillmentId'>) => {
    await updateOrderFulfillmentAction(orderId, {
      fulfillmentId: fulfillment.id,
      ...update,
    });
  };

  // 1. PICKUP Flow
  if (fulfillment.type === "PICKUP") {
    if (fulfillment.status === "PENDING" || fulfillment.status === "IN_PROGRESS") {
      return (
        <div className="flex flex-wrap gap-2">
          <Button
            size="sm"
            onClick={() => handleUpdate({ status: "IN_PROGRESS", pickupStatus: "READY_FOR_PICKUP" })}
            className="gap-2"
          >
            <PackageCheck className="h-4 w-4" />
            {t("detail.actions.markReady")}
          </Button>
          <Button
            variant="outline"
            size="sm"
            onClick={() => handleUpdate({ status: "COMPLETED", pickupStatus: "PICKED_UP" })}
          >
            {t("detail.actions.directPickUp")}
          </Button>
        </div>
      );
    }

    if (fulfillment.pickupStatus === "READY_FOR_PICKUP") {
      return (
        <Button
          size="sm"
          onClick={() => handleUpdate({ status: "COMPLETED", pickupStatus: "PICKED_UP" })}
          className="gap-2"
        >
          <CheckCircle2 className="h-4 w-4" />
          {t("detail.actions.markPickedUp")}
        </Button>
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
            className="gap-2"
          >
            <Truck className="h-4 w-4" />
            {t("detail.actions.dispatch")}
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
        <Button
          size="sm"
          onClick={() => handleUpdate({ status: "COMPLETED", deliveryStatus: "DELIVERED" })}
          className="gap-2"
        >
          <CheckCircle2 className="h-4 w-4" />
          {t("detail.actions.markDelivered")}
        </Button>
      );
    }
  }

  // Fallback / Completed
  return null;
}
