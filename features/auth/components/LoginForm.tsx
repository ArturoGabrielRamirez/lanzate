"use client";

import { yupResolver } from "@hookform/resolvers/yup";
import { LockIcon, MailIcon } from "lucide-react";
import { usePathname } from "next/navigation";
import { useTranslations } from "next-intl";
import { useEffect, useState, useTransition } from "react";
import { toast } from "sonner";

import { handleLoginAction } from "@/features/auth/actions/handle-login.action";
import { handleResendSignupConfirmationAction } from "@/features/auth/actions/handle-resend-signup-confirmation.action";
import { AUTH_ERROR_MESSAGES } from "@/features/auth/constants";
import { createLoginSchema, type LoginInput } from "@/features/auth/schemas/schemaFactory";
import type { LoginFormProps } from "@/features/auth/types";
import { resolveAuthRedirect } from "@/features/auth/utils/resolve-auth-redirect";
import { Button } from "@/features/global/components/button/button";
import { Form } from "@/features/global/components/form";
import { InputField } from "@/features/global/components/form";
import { Text } from "@/features/global/components/typography/text/text";

/**
 * LoginForm Component
 *
 * A client-side form component for user authentication with email and password.
 * Integrates with the global Form wrapper and InputField components for
 * consistent styling, validation, and error handling.
 *
 * Features:
 * - Email and password fields with validation
 * - Integration with React Hook Form via Form wrapper
 * - Yup schema validation for email format
 * - Password visibility toggle for password field
 * - Inline validation error display
 * - Loading states during submission with disabled button
 * - Success redirect to `redirectTo` (checked by resolveAuthRedirect) or /dashboard
 * - Toast notifications for success/error feedback
 * - Full internationalization support (Spanish and English)
 * - Conditional resend-confirmation button when email_not_confirmed error occurs
 *
 * @example
 * ```tsx
 * import { LoginForm } from '@/features/auth/components/LoginForm';
 *
 * export function LoginPage() {
 *   return (
 *     <div>
 *       <h1>Login</h1>
 *       <LoginForm />
 *     </div>
 *   );
 * }
 * ```
 */
export function LoginForm({ redirectTo, submitButtonClassName }: LoginFormProps = {}) {
  const tForm = useTranslations("auth.login.form");
  const tResend = useTranslations("auth.login.resendConfirmation");
  const t = useTranslations();
  const pathname = usePathname();
  const locale = pathname.split('/')[1] ?? 'es';

  const loginSchema = createLoginSchema();

  // A page of this site → the router; a full address (a store on its own
  // subdomain) → a full navigation, the router can't leave this host
  const redirectTarget = resolveAuthRedirect(redirectTo);
  const successRedirect = redirectTarget ? (redirectTarget.kind === 'path' ? redirectTarget.value : undefined) : "/dashboard";
  const handleSuccess = redirectTarget?.kind === 'url' ? () => window.location.assign(redirectTarget.value) : undefined;

  const [showResend, setShowResend] = useState(false);
  const [pendingEmail, setPendingEmail] = useState('');
  const [isResending, startResendTransition] = useTransition();
  const [resendCooldown, setResendCooldown] = useState(0);
  const [resendStatus, setResendStatus] = useState<'idle' | 'sent' | 'rate-limited'>('idle');

  useEffect(() => {
    if (resendCooldown <= 0) return;
    const timer = setTimeout(() => setResendCooldown((s) => s - 1), 1000);
    return () => clearTimeout(timer);
  }, [resendCooldown]);

  /**
   * Wraps handleLoginAction to detect the email_not_confirmed error
   * and toggle the resend-confirmation button accordingly.
   */
  async function handleLogin(data: LoginInput) {
    const result = await handleLoginAction(data, locale, redirectTarget?.value);

    if (result.message === AUTH_ERROR_MESSAGES.EMAIL_NOT_CONFIRMED) {
      setShowResend(true);
      setPendingEmail(data.email);
    } else {
      setShowResend(false);
      setPendingEmail('');
    }

    return result;
  }

  /**
   * Calls handleResendSignupConfirmationAction and shows a toast for the result.
   * Runs inside useTransition to keep the UI responsive.
   */
  function handleResend() {
    startResendTransition(async () => {
      const result = await handleResendSignupConfirmationAction({ email: pendingEmail }, redirectTo);

      if (result.hasError) {
        if (result.message === AUTH_ERROR_MESSAGES.RATE_LIMIT_EXCEEDED) {
          setResendStatus('rate-limited');
          setResendCooldown((result.messageValues?.seconds as number) ?? 60);
        } else {
          toast.error(t(result.message));
        }
      } else {
        setResendStatus('sent');
        setResendCooldown(60);
      }
    });
  }

  return (
    <>
      <Form<LoginInput>
        resolver={yupResolver(loginSchema)}
        formAction={handleLogin}
        successRedirect={successRedirect}
        onSuccess={handleSuccess}
        successMessage={tForm("messages.success")}
        loadingMessage={tForm("messages.loading")}
        contentButton={tForm("actions.submit")}
        className="flex flex-col gap-4 w-full"
        submitButtonClassName={submitButtonClassName}
        resetOnSuccess={false}
      >
        <InputField
          name="email"
          label={tForm("fields.email.label")}
          placeholder={tForm("fields.email.placeholder")}
          type="email"
          startIcon={<MailIcon className="h-4 w-4" />}
          tooltip={tForm("fields.email.tooltip")}
          isRequired
          className="bg-input"
        />
        <InputField
          name="password"
          label={tForm("fields.password.label")}
          placeholder={tForm("fields.password.placeholder")}
          className="bg-input"
          type="password"
          startIcon={<LockIcon className="h-4 w-4" />}
          tooltip={tForm("fields.password.tooltip")}
          isRequired
        />
      </Form>
      {showResend && (
        <div className="flex flex-col items-center gap-1">
          <Button
            variant="link"
            onClick={handleResend}
            disabled={isResending || resendCooldown > 0}
            isLoading={isResending}
            className={resendCooldown > 0 ? 'text-muted-foreground cursor-not-allowed' : ''}
          >
            {isResending
              ? tResend("sending")
              : resendCooldown > 0
              ? t('auth.login.resendConfirmation.cooldown', { seconds: resendCooldown })
              : tResend("button")}
          </Button>
          {resendStatus !== 'idle' && resendCooldown > 0 && (
            <Text size="caption" align="center" leading="relaxed">
              {resendStatus === 'sent'
                ? tResend("sent")
                : t('auth.signup.confirmation.resend.rateLimited')}
            </Text>
          )}
        </div>
      )}
    </>
  );
}
