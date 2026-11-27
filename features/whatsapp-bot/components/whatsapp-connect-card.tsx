"use client";

import { Check, Copy, Info, MessageCircle } from "lucide-react";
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
      ? `${quotaStatus.remaining} mensaje${quotaStatus.remaining !== 1 ? "s" : ""} restante${quotaStatus.remaining !== 1 ? "s" : ""} este mes`
      : null;

  return (
    <BaseSurface className="space-y-5">
      {/* Header */}
      <div className="space-y-1">
        <h3 className="text-base font-semibold leading-none tracking-tight flex items-center gap-2">
          <MessageCircle className="h-5 w-5 text-primary" />
          Navi en WhatsApp
        </h3>
        <Text size="xs">
          Compartí este QR o link para que tus clientes puedan consultarte por
          WhatsApp. Cada mensaje usa tu cuota mensual de Navi.
        </Text>
      </div>

      {/* QR + link */}
      <div className="flex flex-col sm:flex-row gap-6 items-start">
        <div className="shrink-0">
          <canvas
            ref={canvasRef}
            className="rounded-lg border"
            aria-label={`Código QR para consultar la tienda ${storeSubdomain} por WhatsApp`}
          />
        </div>

        <div className="w-full min-w-0 flex-1 space-y-3">
          <Text size="xs" weight="medium">
            Link directo
          </Text>
          <div className="flex min-w-0 items-center gap-2 rounded-md border bg-muted/40 px-3 py-2">
            <Text as="span" size="caption" mono tone="inherit" truncate className="min-w-0 flex-1">{deepLink}</Text>
          </div>
          <Button
            onClick={handleCopyLink}
            aria-label="Copiar link de WhatsApp"
          >
            {copied ? (
              <>
                <Check className="h-4 w-4" />
                ¡Copiado!
              </>
            ) : (
              <>
                <Copy className="h-4 w-4" />
                Copiar link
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
