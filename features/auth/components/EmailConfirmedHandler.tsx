"use client";

import { CheckCircle2, Mail } from "lucide-react";
import { useSearchParams } from "next/navigation";
import { useTranslations } from "next-intl";
import { useEffect } from "react";

import type { EmailConfirmedHandlerState } from "@/features/auth/types/components";
import { Link } from "@/i18n/navigation";

/**
 * EmailConfirmedHandler Component
 *
 * Client component rendered at /[locale]/auth/email-confirmed after Supabase
 * redirects the user following an email change confirmation click.
 *
 * Supabase redirects with ?requestId=xxx&message=... query params.
 * The message tells us which step was confirmed:
 * - contains "other email" → old email confirmed (step 1 of 2)
 * - otherwise → both confirmed (complete)
 *
 * For the first confirmation, calls /api/email-change-confirm?requestId=xxx
 * (unauthenticated) to mark oldEmailConfirmed in the DB so the pending status
 * page shows the correct tick without needing a session in this tab.
 */
export function EmailConfirmedHandler() {
  const t = useTranslations("auth.emailConfirmed");
  const searchParams = useSearchParams();

  const message = searchParams.get("message") ?? "";
  const requestId = searchParams.get("requestId");

  const isFirst =
    message.toLowerCase().includes("other email") ||
    message.toLowerCase().includes("otro");

  const hasMessage = message.length > 0;
  const initialState: EmailConfirmedHandlerState = !hasMessage
    ? "error"
    : isFirst
    ? "first"
    : "complete";

  const state: EmailConfirmedHandlerState = initialState;

  useEffect(() => {
    if (state !== "first" || !requestId) return;

    // Fire-and-forget: mark old email confirmed in DB via unauthenticated endpoint
    fetch(`/api/email-change-confirm?requestId=${encodeURIComponent(requestId)}`)
      .catch((err) => console.error("[EmailConfirmedHandler] Confirm API error:", err));
  // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  if (state === "error") {
    return (
      <div className="flex flex-col items-center gap-4 py-6 text-center" role="alert">
        <div className="rounded-full bg-destructive/20 p-4">
          <Mail className="size-8 text-destructive" aria-hidden="true" />
        </div>
        <p className="text-sm text-destructive">{t("error.invalidToken")}</p>
      </div>
    );
  }

  if (state === "first") {
    return (
      <div className="flex flex-col items-center gap-6 py-6 text-center">
        <div className="rounded-full bg-primary/20 p-4">
          <CheckCircle2 className="size-10 text-primary" aria-hidden="true" />
        </div>
        <div className="space-y-2">
          <h2 className="text-xl font-semibold text-foreground">{t("first.title")}</h2>
          <p className="text-sm text-muted-foreground">{t("first.description")}</p>
          <p className="text-xs text-muted-foreground pt-1">{t("first.hint")}</p>
        </div>
      </div>
    );
  }

  // state === "complete"
  return (
    <div className="flex flex-col items-center gap-6 py-6 text-center">
      <div className="rounded-full bg-green-500/20 p-4">
        <CheckCircle2 className="size-10 text-green-600" aria-hidden="true" />
      </div>
      <div className="space-y-2">
        <h2 className="text-xl font-semibold text-foreground">{t("complete.title")}</h2>
        <p className="text-sm text-muted-foreground">{t("complete.description")}</p>
      </div>
      <Link
        href="/profile/security/email"
        className="text-sm font-medium text-primary hover:underline"
      >
        {t("complete.backToProfile")}
      </Link>
    </div>
  );
}
