"use client";

import { CheckCircle2, Mail } from "lucide-react";
import { useSearchParams } from "next/navigation";
import { useTranslations } from "next-intl";
import { Link } from "@/i18n/navigation";

import type { EmailConfirmedHandlerState } from "@/features/auth/types/components";

/**
 * EmailConfirmedHandler Component
 *
 * Client component rendered at /[locale]/auth/email-confirmed after Supabase
 * redirects the user following an email change confirmation click.
 *
 * Supabase redirects here with ?message=... query param. The message content
 * tells us which step was confirmed:
 * - "Confirmation link accepted" → old email confirmed (step 1 of 2)
 * - "Email updated successfully" (or no "other email" mention) → both confirmed
 *
 * No session is available in this tab (Supabase does not pass tokens for email
 * change confirmations). DB sync happens when the user returns to
 * /profile/security/email and clicks "Verificar estado".
 */
export function EmailConfirmedHandler() {
  const t = useTranslations("auth.emailConfirmed");
  const searchParams = useSearchParams();

  const message = searchParams.get("message") ?? "";

  let state: EmailConfirmedHandlerState = "error";

  if (message.toLowerCase().includes("other email") || message.toLowerCase().includes("otro")) {
    state = "first";
  } else if (
    message.toLowerCase().includes("confirmation link accepted") ||
    message.toLowerCase().includes("email updated") ||
    message.toLowerCase().includes("success")
  ) {
    state = "complete";
  } else if (message.length > 0) {
    // Unknown message from Supabase — treat as first confirmation to be safe
    state = "first";
  }

  if (state === "error") {
    return (
      <div className="flex flex-col items-center gap-4 py-6 text-center" role="alert">
        <div className="rounded-full bg-red-900/30 p-4">
          <Mail className="size-8 text-red-400" aria-hidden="true" />
        </div>
        <p className="text-sm text-red-400">{t("error.invalidToken")}</p>
      </div>
    );
  }

  if (state === "first") {
    return (
      <div className="flex flex-col items-center gap-6 py-6 text-center">
        <div className="rounded-full bg-[#e56c43]/20 p-4">
          <CheckCircle2 className="size-10 text-[#e56c43]" aria-hidden="true" />
        </div>
        <div className="space-y-2">
          <h2 className="text-xl font-semibold text-white">{t("first.title")}</h2>
          <p className="text-sm text-[#999]">{t("first.description")}</p>
          <p className="text-xs text-[#666] pt-1">{t("first.hint")}</p>
        </div>
      </div>
    );
  }

  // state === "complete"
  return (
    <div className="flex flex-col items-center gap-6 py-6 text-center">
      <div className="rounded-full bg-green-900/30 p-4">
        <CheckCircle2 className="size-10 text-green-400" aria-hidden="true" />
      </div>
      <div className="space-y-2">
        <h2 className="text-xl font-semibold text-white">{t("complete.title")}</h2>
        <p className="text-sm text-[#999]">{t("complete.description")}</p>
      </div>
      <Link
        href="/profile/security/email"
        className="text-sm font-medium text-[#e56c43] hover:underline"
      >
        {t("complete.backToProfile")}
      </Link>
    </div>
  );
}
