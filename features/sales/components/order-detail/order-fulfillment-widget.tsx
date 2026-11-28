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
    type === "DELIVERY" ? <Truck className="size-8 text-primary" /> :
    type === "PICKUP"   ? <Building2 className="size-8 text-primary" /> :
    type === "DIGITAL"  ? <Download className="size-8 text-primary" /> :
                          <Package className="size-8 text-primary" />;

  const bannerLabel = type
    ? t(`fulfillmentType.${type}` as Parameters<typeof t>[0]) +
      (type === "PICKUP" && branchName ? ` · ${branchName}` : "")
    : `${t("detail.channel")} · ${t(`channel.${channel}` as Parameters<typeof t>[0])}`;

  return (
    <div className="relative h-56 bg-muted/30">
          <div className="relative h-full w-full bg-[size:32px_32px] bg-[linear-gradient(to_right,rgba(0,0,0,0.07)_1px,transparent_1px),linear-gradient(to_bottom,rgba(0,0,0,0.07)_1px,transparent_1px)] dark:bg-[linear-gradient(to_right,rgba(255,255,255,0.07)_1px,transparent_1px),linear-gradient(to_bottom,rgba(255,255,255,0.07)_1px,transparent_1px)]">
            <div className="absolute left-1/2 top-1/2 flex size-16 -translate-x-1/2 -translate-y-1/2 items-center justify-center rounded-full bg-primary/15 ring-8 ring-primary/10">
              {bannerIcon}
            </div>
            <div className={`absolute inset-x-4 bottom-4 ${FIELD_RADIUS_CLASSNAME} border border-border bg-background/90 p-3 text-sm text-muted-foreground shadow-sm backdrop-blur`}>
              {bannerLabel}
            </div>
          </div>
    </div>
  );
}
