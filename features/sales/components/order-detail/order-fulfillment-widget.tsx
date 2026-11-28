import { Building2, Download, Package, Truck } from "lucide-react";
import { getTranslations } from "next-intl/server";

import { FIELD_RADIUS_CLASSNAME } from "@/features/global/constants/form-field.constants";
import type { OrderFulfillmentWidgetProps } from "@/features/sales/types/order-detail.types";

/** Where the order goes (delivery, pickup at a branch, digital): the footer widget of the order details card. */
export async function OrderFulfillmentWidget({
  fulfillments,
  channel,
  branchName,
}: OrderFulfillmentWidgetProps) {
  const t = await getTranslations("orders");

  const type = fulfillments[0]?.type ?? null;

  const bannerIcon =
    type === "DELIVERY" ? <Truck className="size-5 text-primary" /> :
    type === "PICKUP"   ? <Building2 className="size-5 text-primary" /> :
    type === "DIGITAL"  ? <Download className="size-5 text-primary" /> :
                          <Package className="size-5 text-primary" />;

  const bannerLabel = type
    ? t(`fulfillmentType.${type}` as Parameters<typeof t>[0]) +
      (type === "PICKUP" && branchName ? ` · ${branchName}` : "")
    : `${t("detail.channel")} · ${t(`channel.${channel}` as Parameters<typeof t>[0])}`;

  // The padding of the rest of the card (tiles and items), and a small box inside it
  return (
    <div className="p-3">
      <div className={`relative h-24 overflow-hidden ${FIELD_RADIUS_CLASSNAME} border border-border bg-muted/30`}>
        <div className="relative h-full w-full bg-[size:24px_24px] bg-[linear-gradient(to_right,rgba(0,0,0,0.07)_1px,transparent_1px),linear-gradient(to_bottom,rgba(0,0,0,0.07)_1px,transparent_1px)] dark:bg-[linear-gradient(to_right,rgba(255,255,255,0.07)_1px,transparent_1px),linear-gradient(to_bottom,rgba(255,255,255,0.07)_1px,transparent_1px)]">
          <div className="absolute left-1/2 top-[38%] flex size-10 -translate-x-1/2 -translate-y-1/2 items-center justify-center rounded-full bg-primary/15 ring-4 ring-primary/10">
            {bannerIcon}
          </div>
          <div className={`absolute inset-x-2 bottom-2 ${FIELD_RADIUS_CLASSNAME} border border-border bg-background/90 px-2 py-1 text-xs text-muted-foreground backdrop-blur`}>
            {bannerLabel}
          </div>
        </div>
      </div>
    </div>
  );
}
