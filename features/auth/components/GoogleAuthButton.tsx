"use client";

import { useTranslations } from "next-intl";
import { useTransition } from "react";
import { toast } from "sonner";

import { handleGoogleLoginAction } from "@/features/auth/actions/handle-google-login.action";
import { AUTH_OAUTH_UI_MESSAGES } from "@/features/auth/constants";
import { Button } from "@/features/global/components/button/button";
import { GoogleLogo } from "@/features/global/components/icons";
import { translateMessageKey } from "@/features/global/utils/translate-message-key";
import { cn } from "@/features/shadcn/utils/cn";

/**
 * GoogleAuthButton Component
 *
 * A client-side button component that initiates Google OAuth authentication.
 * Handles the OAuth flow by calling the server action and redirecting the user
 * to Google's authentication page.
 *
 * Features:
 * - Google logo icon
 * - Loading states during OAuth initiation
 * - Error handling with toast notifications
 * - Automatic redirect to Google OAuth page on success
 * - Disabled state while loading
 * - Locale preservation through OAuth flow
 *
 * @param locale - The user's locale preference ('es' or 'en')
 * @param redirectTo - Optional post-auth destination (e.g. `/invite/abc123`),
 *   same value the page reads from `?redirect=` and passes to the password
 *   form — without forwarding it here too, this button silently dropped it
 *   (docs/account-store-branch-lifecycle.md §7, hallazgo 21).
 *
 * @example
 * ```tsx
 * import { GoogleAuthButton } from '@/features/auth/components/GoogleAuthButton';
 *
 * export function LoginPage({ params }: { params: { locale: string } }) {
 *   return (
 *     <div>
 *       <h1>Login</h1>
 *       <GoogleAuthButton locale={params.locale} />
 *     </div>
 *   );
 * }
 * ```
 */
export function GoogleAuthButton({ locale, redirectTo, className }: { locale: string; redirectTo?: string; className?: string }) {
  const [isPending, startTransition] = useTransition();
  const t = useTranslations();
  const isEnabled = process.env.NEXT_PUBLIC_GOOGLE_LOGIN_ENABLED !== 'false';

  const handleGoogleLogin = async () => {
    startTransition(async () => {
      try {
        // Show loading toast
        const loadingToast = toast.loading(t(AUTH_OAUTH_UI_MESSAGES.GOOGLE_LOADING));

        // Call the server action to get OAuth URL, passing locale
        const result = await handleGoogleLoginAction(locale, redirectTo);

        // Dismiss loading toast
        toast.dismiss(loadingToast);

        if (result.hasError) {
          // Show error toast
          toast.error(
            translateMessageKey(
              result.message,
              t,
              t(AUTH_OAUTH_UI_MESSAGES.GOOGLE_ERROR)
            )
          );
          return;
        }

        // Redirect to Google OAuth page
        if (result.payload?.url) {
          toast.info(t(AUTH_OAUTH_UI_MESSAGES.GOOGLE_REDIRECTING));
          window.location.href = result.payload.url;
        } else {
          toast.error(t(AUTH_OAUTH_UI_MESSAGES.NO_REDIRECT_URL));
        }
      } catch (error) {
        toast.error(t(AUTH_OAUTH_UI_MESSAGES.UNEXPECTED_ERROR));
        console.error("Google OAuth error:", error);
      }
    });
  };

  const button = (
    <Button
      type="button"
      onClick={handleGoogleLogin}
      disabled={isPending}
      className={cn("w-full", className)}
      size="lg"
      variant="outline"
    >
      <GoogleLogo className="h-5 w-5 mr-2" />
      {isPending
        ? t(AUTH_OAUTH_UI_MESSAGES.GOOGLE_CONNECTING)
        : t(AUTH_OAUTH_UI_MESSAGES.GOOGLE_BUTTON)}
    </Button>
  );

  if (!isEnabled) {
    return (
      <span className="cursor-not-allowed" title={t("nav.comingSoon")}>
        <span className="pointer-events-none opacity-50">{button}</span>
      </span>
    );
  }

  return button;
}
