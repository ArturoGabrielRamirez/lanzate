"use client";

import { useTranslations } from "next-intl";
import { useTransition } from "react";
import { toast } from "sonner";

import { handleFacebookLoginAction } from "@/features/auth/actions/handle-facebook-login.action";
import { AUTH_OAUTH_UI_MESSAGES } from "@/features/auth/constants";
import { Button } from "@/features/global/components/button/button";
import { FacebookLogo } from "@/features/global/components/icons";
import { translateMessageKey } from "@/features/global/utils/translate-message-key";
import { cn } from "@/features/shadcn/utils/cn";

/**
 * FacebookAuthButton Component
 *
 * A client-side button component that initiates Facebook OAuth authentication.
 * Handles the OAuth flow by calling the server action and redirecting the user
 * to Facebook's authentication page.
 *
 * Features:
 * - Facebook logo icon
 * - Loading states during OAuth initiation
 * - Error handling with toast notifications
 * - Automatic redirect to Facebook OAuth page on success
 * - Disabled state while loading
 * - Locale preservation through OAuth flow
 * - Feature-flag-controlled availability via NEXT_PUBLIC_FACEBOOK_LOGIN_ENABLED
 *   When the env var is falsy, the button renders with a "coming soon" tooltip
 *   and a cursor-not-allowed wrapper to signal the feature is not yet enabled.
 *
 * @param locale - The user's locale preference ('es' or 'en')
 * @param redirectTo - Optional post-auth destination (e.g. `/invite/abc123`),
 *   same value the page reads from `?redirect=` and passes to the password
 *   form — without forwarding it here too, this button silently dropped it
 *   (docs/account-store-branch-lifecycle.md §7, hallazgo 21).
 *
 * @example
 * ```tsx
 * import { FacebookAuthButton } from '@/features/auth/components/FacebookAuthButton';
 *
 * export function LoginPage({ params }: { params: { locale: string } }) {
 *   return (
 *     <div>
 *       <h1>Login</h1>
 *       <FacebookAuthButton locale={params.locale} />
 *     </div>
 *   );
 * }
 * ```
 */
export function FacebookAuthButton({ locale, redirectTo, className }: { locale: string; redirectTo?: string; className?: string }) {
  const [isPending, startTransition] = useTransition();
  const t = useTranslations();
  const isEnabled = process.env.NEXT_PUBLIC_FACEBOOK_LOGIN_ENABLED === 'true';

  const handleFacebookLogin = async () => {
    startTransition(async () => {
      try {
        // Show loading toast
        const loadingToast = toast.loading(t(AUTH_OAUTH_UI_MESSAGES.FACEBOOK_LOADING));

        // Call the server action to get OAuth URL, passing locale
        const result = await handleFacebookLoginAction(locale, redirectTo);

        // Dismiss loading toast
        toast.dismiss(loadingToast);

        if (result.hasError) {
          // Show error toast
          toast.error(
            translateMessageKey(
              result.message,
              t,
              t(AUTH_OAUTH_UI_MESSAGES.FACEBOOK_ERROR)
            )
          );
          return;
        }

        // Redirect to Facebook OAuth page
        if (result.payload?.url) {
          toast.info(t(AUTH_OAUTH_UI_MESSAGES.FACEBOOK_REDIRECTING));
          window.location.href = result.payload.url;
        } else {
          toast.error(t(AUTH_OAUTH_UI_MESSAGES.NO_REDIRECT_URL));
        }
      } catch (error) {
        toast.error(t(AUTH_OAUTH_UI_MESSAGES.UNEXPECTED_ERROR));
        console.error("Facebook OAuth error:", error);
      }
    });
  };

  const button = (
    <Button
      type="button"
      onClick={handleFacebookLogin}
      disabled={isPending}
      className={cn("w-full", className)}
      size="lg"
      variant="outline"
    >
      <FacebookLogo className="h-5 w-5 mr-2" />
      {isPending
        ? t(AUTH_OAUTH_UI_MESSAGES.FACEBOOK_CONNECTING)
        : t(AUTH_OAUTH_UI_MESSAGES.FACEBOOK_BUTTON)}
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
