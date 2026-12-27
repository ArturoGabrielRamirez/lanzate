"use client";

import { Check, Copy, Info, MessageCircle } from "lucide-react";
import { useTranslations } from "next-intl";
import QRCode from "qrcode";
import { useEffect, useRef, useState } from "react";

import { BaseSurface } from "@/features/global/components/base-surface/base-surface";
import { Button } from "@/features/global/components/button/button";
import { Text } from "@/features/global/components/typography/text/text";
import type { WhatsappConnectCardProps } from "@/features/whatsapp-bot/types";
import { buildDeepLink } from "@/features/whatsapp-bot/utils";

export function WhatsappConnectCard({
  storeSubdomain,
  quotaStatus,
}: WhatsappConnectCardProps) {
  if (!process.env.NEXT_PUBLIC_WHATSAPP_PHONE_NUMBER) return null;

  return (
    <WhatsappConnectCardInner
      storeSubdomain={storeSubdomain}
      quotaStatus={quotaStatus}
    />
  );
}

function WhatsappConnectCardInner({
  storeSubdomain,
  quotaStatus,
}: WhatsappConnectCardProps) {
  const t = useTranslations("store.settings.general.whatsapp");
  const deepLink = buildDeepLink(storeSubdomain);
  const canvasRef = useRef<HTMLCanvasElement>(null);
  const [copied, setCopied] = useState(false);

  useEffect(() => {
    if (!canvasRef.current) return;

    QRCode.toCanvas(canvasRef.current, deepLink, {
      width: 180,
      margin: 2,
      color: { dark: "#000000", light: "#ffffff" },
    }).catch((err: unknown) => {
      console.error("[WhatsApp QR] Failed to generate QR code:", err);
    });
  }, [deepLink]);

  async function handleCopyLink() {
    try {
      await navigator.clipboard.writeText(deepLink);
      setCopied(true);
      setTimeout(() => setCopied(false), 2000);
    } catch {
      // Clipboard API unavailable — no-op
    }
  }

  const remainingText =
    quotaStatus !== null
      ? t("remaining", { count: quotaStatus.remaining })
      : null;

  return (
    <BaseSurface className="space-y-5">
      {/* Header */}
      <div className="space-y-1">
        <h3 className="text-base font-semibold leading-none tracking-tight flex items-center gap-2">
          <MessageCircle className="h-5 w-5 text-primary" />
          {t("title")}
        </h3>
        <Text size="xs">
          {t("description")}
        </Text>
      </div>

      {/* QR + link */}
      <div className="flex flex-col sm:flex-row gap-6 items-start">
        <div className="shrink-0">
          <canvas
            ref={canvasRef}
            className="rounded-lg border"
            aria-label={t("qrAriaLabel", { subdomain: storeSubdomain })}
          />
        </div>

        <div className="w-full min-w-0 flex-1 space-y-3">
          <Text size="xs" weight="medium">
            {t("directLink")}
          </Text>
          <div className="flex min-w-0 items-center gap-2 rounded-md border bg-muted/40 px-3 py-2">
            <Text as="span" size="caption" mono tone="inherit" truncate className="min-w-0 flex-1">{deepLink}</Text>
          </div>
          <Button
            onClick={handleCopyLink}
            aria-label={t("copyLinkAriaLabel")}
          >
            {copied ? (
              <>
                <Check className="h-4 w-4" />
                {t("copied")}
              </>
            ) : (
              <>
                <Copy className="h-4 w-4" />
                {t("copyLink")}
              </>
            )}
          </Button>
        </div>
      </div>

      {/* Quota counter */}
      {remainingText && (
        <div className="flex items-center gap-2 rounded-md bg-muted/50 px-3 py-2 text-sm text-muted-foreground">
          <Info className="h-4 w-4 shrink-0" />
          <span>{remainingText}</span>
        </div>
      )}
    </BaseSurface>
  );
}
