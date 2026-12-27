"use client";

import { useTranslations } from "next-intl";

import { Text } from "@/features/global/components/typography/text/text";
import { formatCurrency } from "@/features/global/utils/format-currency";
import type { TimelineOrderRowProps } from "@/features/stores/types/branch-detail.types";
import { Link } from "@/i18n/navigation";

export function TimelineOrderRow({ order, subdomain }: TimelineOrderRowProps) {
  const t = useTranslations("store.branches.detail.todayActivity");

  return (
    <Link
      href={`/stores/${subdomain}/orders/${order.id}`}
      className="grid grid-cols-[auto_1fr_auto] items-center gap-3 rounded-md border border-border bg-background/60 px-3 py-2 transition-colors hover:bg-primary/5"
    >
      <Text as="span" size="caption" mono tone="primary" weight="bold">
        #{String(order.saleNumber).padStart(4, "0")}
      </Text>
      <span className="min-w-0">
        <span className="block truncate text-sm font-medium">
          {order.customerName ?? t("unknownCustomer")}
        </span>
        <span className="block text-xs text-muted-foreground">
          {t("items", { count: order.itemCount })}
          {order.pickupFromBranchName && ` · ${t("pickupFrom", { branch: order.pickupFromBranchName })}`}
        </span>
      </span>
      <span className="text-sm font-semibold">
        {formatCurrency(order.total, "es-AR", order.currency)}
      </span>
    </Link>
  );
}
