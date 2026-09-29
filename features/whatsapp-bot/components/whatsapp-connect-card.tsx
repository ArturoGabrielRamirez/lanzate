"use client";

/**
 * WhatsApp Connect Card Component
 *
 * Displays the WhatsApp deep link and QR code for a store's customers.
 * Only renders when NEXT_PUBLIC_WHATSAPP_PHONE_NUMBER is set in the environment.
 *
 * Features:
 * - Deep link: https://wa.me/{phone}?text=hola+{subdomain}
 * - "Copiar link" button with clipboard feedback
 * - QR code generated client-side via the `qrcode` library
 * - Quota remaining counter
 */

import QRCode from "qrcode";
import { useEffect, useRef, useState } from "react";


import type { QuotaStatus } from "@/features/ai-assistant/types/ai-assistant.types";

export interface WhatsappConnectCardProps {
  storeSubdomain: string;
  quotaStatus: QuotaStatus | null;
}

/**
 * Strips all non-digit characters from a phone number string.
 * E.g. "+54 9 11 1234-5678" → "5491112345678"
 */
function stripNonDigits(phone: string): string {
  return phone.replace(/\D/g, "");
}

/**
 * Builds the WhatsApp deep link for the given subdomain.
 */
function buildDeepLink(subdomain: string): string {
  const rawPhone = process.env.NEXT_PUBLIC_WHATSAPP_PHONE_NUMBER ?? "";
  const cleanPhone = stripNonDigits(rawPhone);
  return `https://wa.me/${cleanPhone}?text=hola+${subdomain}`;
}

export function WhatsappConnectCard({
  storeSubdomain,
  quotaStatus,
}: WhatsappConnectCardProps) {
  // Only render when the WhatsApp number is configured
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

  // Generate QR code on mount
  useEffect(() => {
    if (!canvasRef.current) return;

    QRCode.toCanvas(canvasRef.current, deepLink, {
      width: 180,
      margin: 2,
      color: {
        dark: "#000000",
        light: "#ffffff",
      },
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
      // Fallback: select the text manually
    }
  }

  const remainingText =
    quotaStatus !== null
      ? `${quotaStatus.remaining} mensaje${quotaStatus.remaining !== 1 ? "s" : ""} restante${quotaStatus.remaining !== 1 ? "s" : ""} este mes`
      : null;

  return (
    <div className="rounded-xl border bg-card text-card-foreground shadow-sm p-6 space-y-5">
      {/* Header */}
      <div className="space-y-1">
        <h3 className="text-base font-semibold leading-none tracking-tight flex items-center gap-2">
          <span className="text-xl">💬</span>
          Navi en WhatsApp
        </h3>
        <p className="text-sm text-muted-foreground">
          Compartí este QR o link para que tus clientes puedan consultarte por
          WhatsApp. Cada mensaje usa tu cuota mensual de Navi.
        </p>
      </div>

      {/* QR code + link layout */}
      <div className="flex flex-col sm:flex-row gap-6 items-start">
        {/* QR code */}
        <div className="shrink-0">
          <canvas
            ref={canvasRef}
            className="rounded-lg border"
            aria-label={`Código QR para consultar la tienda ${storeSubdomain} por WhatsApp`}
          />
        </div>

        {/* Link section */}
        <div className="flex-1 space-y-3">
          <p className="text-sm font-medium text-muted-foreground">
            Link directo
          </p>
          <div className="flex items-center gap-2 rounded-md border bg-muted/40 px-3 py-2 text-sm break-all">
            <span className="truncate flex-1 font-mono text-xs">{deepLink}</span>
          </div>

          <button
            onClick={handleCopyLink}
            className="inline-flex items-center gap-2 rounded-md bg-primary px-4 py-2 text-sm font-medium text-primary-foreground shadow transition-colors hover:bg-primary/90 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring"
            aria-label="Copiar link de WhatsApp"
          >
            {copied ? (
              <>
                <svg
                  className="h-4 w-4"
                  fill="none"
                  viewBox="0 0 24 24"
                  stroke="currentColor"
                  strokeWidth={2}
                  aria-hidden="true"
                >
                  <path
                    strokeLinecap="round"
                    strokeLinejoin="round"
                    d="M5 13l4 4L19 7"
                  />
                </svg>
                ¡Copiado!
              </>
            ) : (
              <>
                <svg
                  className="h-4 w-4"
                  fill="none"
                  viewBox="0 0 24 24"
                  stroke="currentColor"
                  strokeWidth={2}
                  aria-hidden="true"
                >
                  <path
                    strokeLinecap="round"
                    strokeLinejoin="round"
                    d="M8 5H6a2 2 0 00-2 2v12a2 2 0 002 2h10a2 2 0 002-2v-1M8 5a2 2 0 002 2h2a2 2 0 002-2M8 5a2 2 0 012-2h2a2 2 0 012 2m0 0h2a2 2 0 012 2v3m2 4H10m0 0l3-3m-3 3l3 3"
                  />
                </svg>
                Copiar link
              </>
            )}
          </button>
        </div>
      </div>

      {/* Quota counter */}
      {remainingText && (
        <div className="flex items-center gap-2 rounded-md bg-muted/50 px-3 py-2 text-sm text-muted-foreground">
          <svg
            className="h-4 w-4 shrink-0"
            fill="none"
            viewBox="0 0 24 24"
            stroke="currentColor"
            strokeWidth={2}
            aria-hidden="true"
          >
            <path
              strokeLinecap="round"
              strokeLinejoin="round"
              d="M13 16h-1v-4h-1m1-4h.01M21 12a9 9 0 11-18 0 9 9 0 0118 0z"
            />
          </svg>
          <span>{remainingText}</span>
        </div>
      )}
    </div>
  );
}
