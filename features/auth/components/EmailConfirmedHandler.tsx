"use client";

import { CheckCircle2, Mail } from "lucide-react";
import { useSearchParams } from "next/navigation";
import { useTranslations } from "next-intl";
import { useEffect } from "react";

import type { EmailConfirmedHandlerState } from "@/features/auth/types/components";
import { Button } from "@/features/global/components/button/button";
import { Item } from "@/features/global/components/item/item";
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
      <Item
        className="flex flex-col gap-2 rounded-none py-6 shadow-none"
        variant="destructive"
        layout="vertical"
        size="lg"
        icon={<Mail className="h-5 w-5" aria-hidden="true" />}
        iconVariant="destructive"
        iconRounded="full"
        label={t("error.title")}
        description={
          <>
            {t("error.invalidToken")}
            <span className="block pt-1 text-muted-foreground/80">
              {t("error.retryHint")}
            </span>
            <Button asChild className="mt-3">
              <Link href="/profile/email">{t("error.retryButton")}</Link>
            </Button>
          </>
        }
        role="alert"
      />
    );
  }

  if (state === "first") {
    return (
      <Item
        className="flex flex-col gap-2 rounded-none py-6 shadow-none"
        variant="default"
        layout="vertical"
        size="lg"
        icon={<CheckCircle2 className="h-5 w-5" aria-hidden="true" />}
        iconVariant="primary"
        iconRounded="full"
        label={t("first.title")}
        description={
          <>
            {t("first.description")}
            <span className="block pt-1 text-muted-foreground/80">{t("first.hint")}</span>
          </>
        }
      />
    );
  }

  // state === "complete"
  return (
    <div className="flex flex-col items-center gap-4">
      <Item
        className="flex flex-col gap-2 rounded-none py-6 shadow-none"
        variant="default"
        layout="vertical"
        size="lg"
        icon={<CheckCircle2 className="h-5 w-5" aria-hidden="true" />}
        iconVariant="success"
        iconRounded="full"
        label={t("complete.title")}
        description={t("complete.description")}
      />
      <Link
        href="/profile/email"
        className="text-sm font-medium text-primary hover:underline"
      >
        {t("complete.backToProfile")}
      </Link>
    </div>
  );
}
