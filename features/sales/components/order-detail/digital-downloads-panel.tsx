"use client";

import { Download, Mail } from "lucide-react";
import { useTranslations } from "next-intl";
import { useState } from "react";

import { Badge } from "@/features/global/components/badge/badge";
import { Button } from "@/features/global/components/button/button";
import { Item } from "@/features/global/components/item/item";
import { Text } from "@/features/global/components/typography/text/text";
import { ResendDigitalLinkDialog } from "@/features/sales/components/order-detail/resend-digital-link-dialog";
import type { DigitalDownloadsPanelProps } from "@/features/sales/types/order-detail.types";

/**
 * The downloads of a digital delivery in the order detail
 * (sales-digital-delivery-plan.md, fase 6): each product with how many times
 * it was downloaded (of its limit), revoked ones marked, whether the link
 * email went out, and "Reenviar link" while anything is still downloadable.
 */
export function DigitalDownloadsPanel({ orderId, fulfillment, customerEmail }: DigitalDownloadsPanelProps) {
  const t = useTranslations("orders.detail.digital");
  const [resendOpen, setResendOpen] = useState(false);

  const grants = fulfillment.digitalGrants;
  if (grants.length === 0) return null;

  const live = grants.filter((grant) => !grant.revokedAt);
  const released = fulfillment.digitalStatus === "AVAILABLE" || fulfillment.digitalStatus === "DELIVERED";
  const allEmailed = live.length > 0 && live.every((grant) => grant.emailSentAt);
  const emailLine = !customerEmail
    ? t("noEmail")
    : allEmailed
      ? t("emailSent", { email: customerEmail })
      : t("emailNotSent");

  return (
    <div className="flex flex-col gap-1">
      {grants.map((grant) => {
        const name = [grant.orderItem.productNameSnapshot, grant.orderItem.variantNameSnapshot].filter(Boolean).join(" — ");
        return (
          <Item
            key={grant.id}
            layout="horizontal"
            size="sm"
            padding="none"
            rounded="md"
            variant="ghost"
            className="border-0"
            icon={<Download className="h-4 w-4" />}
            iconVariant={grant.revokedAt ? "default" : "primary"}
            label={name}
            suffix={
              grant.revokedAt ? (
                <Badge variant="muted" size="sm">{t("revoked")}</Badge>
              ) : (
                <Text size="xs" className="font-semibold font-mono">
                  {grant.downloadLimit !== null
                    ? t("downloadsOf", { count: grant.downloadCount, limit: grant.downloadLimit })
                    : t("downloadsCount", { count: grant.downloadCount })}
                </Text>
              )
            }
          />
        );
      })}

      <div className="flex flex-wrap items-center justify-between gap-2 px-1 pt-1">
        <Text size="xs" className="text-muted-foreground">{emailLine}</Text>
        {released && live.length > 0 && (
          <Button size="xs" variant="outline" startIcon={<Mail />} onClick={() => setResendOpen(true)}>
            {t("resend")}
          </Button>
        )}
      </div>

      <ResendDigitalLinkDialog
        orderId={orderId}
        customerEmail={customerEmail}
        open={resendOpen}
        onOpenChange={setResendOpen}
      />
    </div>
  );
}
