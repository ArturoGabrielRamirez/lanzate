"use client";

import { CheckCircle2, Mail } from "lucide-react";
import { useEffect, useState } from "react";
import { useTranslations } from "next-intl";

import { handleEmailConfirmationAction } from "@/features/auth/actions/handle-email-confirmation.action";
import { createClient } from "@/lib/supabase/client";
import type { EmailConfirmedHandlerState } from "@/features/auth/types/components";

/**
 * EmailConfirmedHandler Component
 *
 * Client component rendered at /auth/email-confirmed after the user clicks
 * a Supabase email change confirmation link. Reads the URL hash fragment
 * on mount to extract the tokens (#access_token=...&refresh_token=...&type=email_change).
 *
 * Flow:
 * 1. Parse window.location.hash for access_token, refresh_token, type
 * 2. Validate type === 'email_change'
 * 3. Call supabase.auth.setSession() to activate the session
 * 4. Call supabase.auth.getUser() to inspect user state
 * 5. Determine isComplete: user.new_email === null means both sides confirmed
 * 6. Call handleEmailConfirmationAction({ isComplete }) to record the confirmation
 * 7. Set state to 'first' or 'complete' based on isComplete
 *
 * States:
 * - loading: Parsing hash, establishing session, calling action
 * - error: Invalid/missing token or session error
 * - first: Old email confirmed — prompts user to confirm from new email
 * - complete: Both emails confirmed — email change is finalized
 */
export function EmailConfirmedHandler() {
  const t = useTranslations("auth.emailConfirmed");

  const [state, setState] = useState<EmailConfirmedHandlerState>("loading");
  const [errorMessage, setErrorMessage] = useState<string | null>(null);
  const [newEmail, setNewEmail] = useState<string | null>(null);
  const [finalEmail, setFinalEmail] = useState<string | null>(null);

  useEffect(() => {
    async function handleHash() {
      const hash = window.location.hash.slice(1); // remove leading '#'

      if (!hash) {
        setErrorMessage(t("error.invalidToken"));
        setState("error");
        return;
      }

      const params = new URLSearchParams(hash);

      // Handle error params from Supabase (e.g. access_denied)
      const error = params.get("error");
      if (error) {
        setErrorMessage(t("error.invalidToken"));
        setState("error");
        return;
      }

      const accessToken = params.get("access_token");
      const refreshToken = params.get("refresh_token");
      const type = params.get("type");

      if (!accessToken || !refreshToken || type !== "email_change") {
        setErrorMessage(t("error.invalidToken"));
        setState("error");
        return;
      }

      try {
        const supabase = createClient();

        const { error: sessionError } = await supabase.auth.setSession({
          access_token: accessToken,
          refresh_token: refreshToken,
        });

        if (sessionError) {
          console.error("[EmailConfirmedHandler] Session error:", sessionError);

          const isExpired =
            sessionError.message?.toLowerCase().includes("expired") ||
            sessionError.message?.toLowerCase().includes("invalid");

          setErrorMessage(isExpired ? t("error.expiredLink") : t("error.invalidToken"));
          setState("error");
          return;
        }

        const { data: { user }, error: userError } = await supabase.auth.getUser();

        if (userError || !user) {
          console.error("[EmailConfirmedHandler] Get user error:", userError);
          setErrorMessage(t("error.invalidToken"));
          setState("error");
          return;
        }

        // new_email being null means Supabase completed the change (both confirmations done)
        // new_email being set means only the first confirmation was recorded
        const isComplete = user.new_email === null || user.new_email === undefined;

        // Capture email info for the UI before calling the server action
        if (isComplete) {
          setFinalEmail(user.email ?? null);
        } else {
          setNewEmail(user.new_email ?? null);
        }

        await handleEmailConfirmationAction({ isComplete });

        setState(isComplete ? "complete" : "first");
      } catch (err) {
        console.error("[EmailConfirmedHandler] Unexpected error:", err);
        setErrorMessage(t("error.invalidToken"));
        setState("error");
      }
    }

    void handleHash();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  if (state === "loading") {
    return (
      <div
        className="flex flex-col items-center justify-center gap-4 py-8"
        role="status"
        aria-label={t("loading")}
      >
        {/* Spinner */}
        <div
          className="h-8 w-8 animate-spin rounded-full border-4 border-[#333] border-t-[#e56c43]"
          aria-hidden="true"
        />
        <p className="text-sm text-[#999]">{t("loading")}</p>
      </div>
    );
  }

  if (state === "error") {
    return (
      <div
        className="flex flex-col items-center gap-4 py-6 text-center"
        role="alert"
      >
        <div className="rounded-full bg-red-900/30 p-4">
          <Mail className="size-8 text-red-400" aria-hidden="true" />
        </div>
        <p className="text-sm text-red-400">{errorMessage ?? t("error.invalidToken")}</p>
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
          <p className="text-sm text-[#999]">
            {t("first.description")}
          </p>
          {newEmail && (
            <p className="text-sm font-medium text-[#e56c43]">{newEmail}</p>
          )}
          <p className="text-xs text-[#666] pt-1">{t("first.hint")}</p>
        </div>
      </div>
    );
  }

  // state === 'complete'
  return (
    <div className="flex flex-col items-center gap-6 py-6 text-center">
      <div className="rounded-full bg-green-900/30 p-4">
        <CheckCircle2 className="size-10 text-green-400" aria-hidden="true" />
      </div>
      <div className="space-y-2">
        <h2 className="text-xl font-semibold text-white">{t("complete.title")}</h2>
        <p className="text-sm text-[#999]">{t("complete.description")}</p>
        {finalEmail && (
          <p className="text-sm font-medium text-[#e56c43]">{finalEmail}</p>
        )}
      </div>
      <a
        href="/es/profile/security"
        className="text-sm font-medium text-[#e56c43] hover:underline"
      >
        {t("complete.backToProfile")}
      </a>
    </div>
  );
}
