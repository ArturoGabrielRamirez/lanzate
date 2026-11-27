"use client";

import { AlertCircle } from "lucide-react";
import { useTranslations } from "next-intl";
import { useEffect, useState } from "react";

import { PasswordResetForm } from "@/features/auth/components/PasswordResetForm";
import type {
  PasswordResetHandlerState,
  PasswordResetHandlerErrorInfo,
} from "@/features/auth/types/components";
import { Button } from "@/features/global/components/button/button";
import { Item } from "@/features/global/components/item/item";
import { Spinner } from "@/features/global/components/spinner/spinner";
import { Text } from "@/features/global/components/typography/text/text";
import { Link } from "@/i18n/navigation";
import { createClient } from "@/lib/supabase/client";

/**
 * PasswordResetHandler Component
 *
 * Client component that reads the URL hash fragment on mount to extract
 * the Supabase recovery tokens (#access_token=...&refresh_token=...&type=recovery).
 *
 * Once the tokens are parsed, it calls supabase.auth.setSession() to establish
 * the recovery session. Only after the session is active does it render
 * the existing PasswordResetForm so the user can set a new password.
 *
 * Three states:
 * - loading: Parsing hash and establishing session
 * - error: Missing/invalid token or OAuth-only account
 * - success: Session established, renders PasswordResetForm
 *
 * Edge case: If the hash contains error=access_denied (e.g. OAuth-only user
 * who never set a password), a specific message is shown explaining they signed
 * in with Google and must create a password from their profile.
 */
export function PasswordResetHandler() {
  const t = useTranslations("auth.resetPasswordUpdate.handler");

  const [state, setState] = useState<PasswordResetHandlerState>("loading");
  const [errorInfo, setErrorInfo] = useState<PasswordResetHandlerErrorInfo | null>(null);

  useEffect(() => {
    async function handleHash() {
      // New flow: /auth/confirm already verified the link and left the session in cookies
      const search = new URLSearchParams(window.location.search);
      const queryError = search.get("error");
      if (queryError) {
        setErrorInfo({
          message: queryError === "expired" ? t("error.expiredLink") : t("error.invalidToken"),
          showRequestLink: true,
        });
        setState("error");
        return;
      }
      if (search.get("recovery") === "1") {
        const { data } = await createClient().auth.getSession();
        if (data.session) {
          setState("success");
        } else {
          setErrorInfo({ message: t("error.expiredLink"), showRequestLink: true });
          setState("error");
        }
        return;
      }

      // Older links: tokens come in the URL hash
      const hash = window.location.hash.slice(1); // remove leading '#'

      if (!hash) {
        setErrorInfo({
          message: t("error.invalidToken"),
          showRequestLink: true,
        });
        setState("error");
        return;
      }

      const params = new URLSearchParams(hash);

      // Handle OAuth-only users or access denied errors
      const error = params.get("error");
      const errorDescription = params.get("error_description") ?? "";

      if (
        error === "access_denied" ||
        errorDescription.toLowerCase().includes("oauth") ||
        errorDescription.toLowerCase().includes("provider")
      ) {
        setErrorInfo({
          message: t("error.oauthUser"),
          showRequestLink: false,
        });
        setState("error");
        return;
      }

      const accessToken = params.get("access_token");
      const refreshToken = params.get("refresh_token");
      const type = params.get("type");

      if (!accessToken || !refreshToken || type !== "recovery") {
        setErrorInfo({
          message: t("error.invalidToken"),
          showRequestLink: true,
        });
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
          console.error("[PasswordResetHandler] Session error:", sessionError);

          const isExpired =
            sessionError.message?.toLowerCase().includes("expired") ||
            sessionError.message?.toLowerCase().includes("invalid");

          setErrorInfo({
            message: isExpired ? t("error.expiredLink") : t("error.invalidToken"),
            showRequestLink: true,
          });
          setState("error");
          return;
        }

        setState("success");
      } catch (err) {
        console.error("[PasswordResetHandler] Unexpected error:", err);
        setErrorInfo({
          message: t("error.invalidToken"),
          showRequestLink: true,
        });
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
        <Spinner size="lg" className="text-primary" />
        <Text size="sm" weight="normal" className="text-muted-foreground">
          {t("loading")}
        </Text>
      </div>
    );
  }

  if (state === "error" && errorInfo) {
    return (
      <div className="flex flex-col gap-4 py-4">
        <Item
          layout="horizontal"
          variant="destructive"
          size="sm"
          icon={<AlertCircle className="h-5 w-5" aria-hidden="true" />}
          iconVariant="destructive"
          description={errorInfo.message}
          role="alert"
        />
        {errorInfo.showRequestLink && (
          <Button asChild>
            <Link href="/reset-password">{t("error.requestNewLink")}</Link>
          </Button>
        )}
      </div>
    );
  }

  return <PasswordResetForm />;
}
