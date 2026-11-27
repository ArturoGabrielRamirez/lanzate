"use client";

import { CheckCircle2, Clock, Mail, RefreshCw } from "lucide-react";
import { useRouter } from "next/navigation";
import { useTranslations } from "next-intl";
import { useEffect, useState, useTransition } from "react";
import { toast } from "sonner";

import { handleCancelEmailChangeAction } from "@/features/auth/actions/handle-cancel-email-change.action";
import { handleCheckEmailChangeStatusAction } from "@/features/auth/actions/handle-check-email-change-status.action";
import { handleResendEmailChangeAction } from "@/features/auth/actions/handle-resend-email-change.action";
import { AUTH_SUCCESS_MESSAGES } from "@/features/auth/constants";
import {
  COMPLETION_DELAY_MS,
  POLL_INTERVAL_MS,
  RESEND_COOLDOWN_S,
} from "@/features/auth/constants/email-change.constants";
import type { EmailChangePendingStatusProps } from "@/features/auth/types/components";
import { BaseCard, BaseCardContent } from "@/features/global/components/base-card";
import { Button } from "@/features/global/components/button/button";
import { Spinner } from "@/features/global/components/spinner/spinner";
import { Text } from "@/features/global/components/typography/text/text";

/**
 * EmailChangePendingStatus Component
 *
 * Displays the pending email change state for a user who has submitted a change
 * request but not yet completed both confirmation steps.
 *
 * Polls every 5 seconds automatically. When completion is detected:
 * - Both ticks flip green immediately (client-side, before re-render)
 * - Toast is shown
 * - After 1.5s, router.refresh() transitions back to the email change form
 */
export function EmailChangePendingStatus({
  oldEmail,
  newEmail,
  expiresAt,
  createdAt,
  oldEmailConfirmed,
  newEmailConfirmed,
}: EmailChangePendingStatusProps) {
  const t = useTranslations("auth.security.email.pending");
  const tSuccess = useTranslations("auth.success");
  const router = useRouter();
  const [isVerifying, startVerifyTransition] = useTransition();
  const [isCancelling, startCancelTransition] = useTransition();
  const [isResending, startResendTransition] = useTransition();
  const [isCompleting, setIsCompleting] = useState(false);

  // Initialize cooldown from createdAt — the initial request just sent emails
  // so Supabase's rate limit window is already active.
  const [resendCooldown, setResendCooldown] = useState(() => {
    const elapsed = Math.floor((Date.now() - new Date(createdAt).getTime()) / 1000);
    return Math.max(0, RESEND_COOLDOWN_S - elapsed);
  });

  // Compute human-readable time remaining
  const expiresDate = new Date(expiresAt);
  const now = new Date();
  const diffMs = expiresDate.getTime() - now.getTime();
  const diffMinutes = Math.max(0, Math.floor(diffMs / 60000));
  const diffHours = Math.floor(diffMinutes / 60);
  const remainingMinutes = diffMinutes % 60;
  const timeRemaining =
    diffHours > 0
      ? `${diffHours}h ${remainingMinutes}m`
      : `${remainingMinutes}m`;

  // Auto-poll every 5s — silent on errors, clears itself on completion
  useEffect(() => {
    const interval = setInterval(async () => {
      const result = await handleCheckEmailChangeStatusAction();
      if (!result.hasError && result.message === AUTH_SUCCESS_MESSAGES.EMAIL_CHANGE_COMPLETED) {
        clearInterval(interval);
        setIsCompleting(true);
      }
    }, POLL_INTERVAL_MS);

    return () => clearInterval(interval);
  }, []);

  // Resend cooldown countdown — decrements once per second until zero
  useEffect(() => {
    if (resendCooldown === 0) return;
    const timer = setTimeout(() => setResendCooldown((s) => Math.max(0, s - 1)), 1000);
    return () => clearTimeout(timer);
  }, [resendCooldown]);

  // When completion is detected: show toast then transition back to form
  useEffect(() => {
    if (!isCompleting) return;
    toast.success(tSuccess("emailChangeCompleted"));
    const timer = setTimeout(() => router.refresh(), COMPLETION_DELAY_MS);
    return () => clearTimeout(timer);
  }, [isCompleting]); // eslint-disable-line react-hooks/exhaustive-deps

  const isAnyLoading = isVerifying || isCancelling || isResending || isCompleting;
  const isResendDisabled = isAnyLoading || resendCooldown > 0;

  // During the completion animation both ticks show green immediately
  const showOldConfirmed = oldEmailConfirmed || isCompleting;
  const showNewConfirmed = newEmailConfirmed || isCompleting;

  function handleVerify() {
    startVerifyTransition(async () => {
      const result = await handleCheckEmailChangeStatusAction();

      if (result.hasError) {
        toast.error(result.message);
        return;
      }

      if (result.message === AUTH_SUCCESS_MESSAGES.EMAIL_CHANGE_COMPLETED) {
        setIsCompleting(true);
        return;
      }

      router.refresh();
    });
  }

  function handleCancel() {
    startCancelTransition(async () => {
      const result = await handleCancelEmailChangeAction();

      if (result.hasError) {
        toast.error(result.message);
        return;
      }

      toast.success(result.message);
      router.refresh();
    });
  }

  function handleResend() {
    startResendTransition(async () => {
      const result = await handleResendEmailChangeAction();

      if (result.hasError) {
        const retryAfter = result.messageValues?.seconds;
        if (typeof retryAfter === 'number') {
          // 429 from Supabase — start countdown silently instead of toasting
          setResendCooldown(retryAfter);
          return;
        }
        toast.error(result.message);
        return;
      }

      toast.success(tSuccess("emailChangeResent"));
      setResendCooldown(RESEND_COOLDOWN_S);
    });
  }

  return (
    <div className="space-y-6">
      <div className="space-y-1">
        <h3 className="text-base font-semibold">{t("title")}</h3>
        <Text size="xs">{t("description")}</Text>
      </div>

      <BaseCard variant="default" rounded="md" grainy>
        <BaseCardContent className="space-y-4">
          {/* Email addresses involved */}
          <div className="space-y-3">
            <div className="flex items-center gap-3">
              <Mail className="size-4 text-muted-foreground shrink-0" />
              <div>
                <Text size="caption">{t("steps.oldEmail")}</Text>
                <Text size="xs" tone="inherit" weight="medium">{oldEmail}</Text>
              </div>
            </div>
            <div className="flex items-center gap-3">
              <Mail className="size-4 text-primary shrink-0" />
              <div>
                <Text size="caption">{t("steps.newEmail")}</Text>
                <Text size="xs" tone="inherit" weight="medium">{newEmail}</Text>
              </div>
            </div>
          </div>

          {/* Step indicators — reflect actual confirmation state */}
          <div className="space-y-2 pt-2 border-t">
            <div className="flex items-center gap-2">
              {showOldConfirmed ? (
                <CheckCircle2 className="size-4 text-green-500" />
              ) : (
                <Clock className="size-4 text-amber-500" />
              )}
              <span className="text-sm text-muted-foreground">
                {showOldConfirmed
                  ? t("status.confirmed")
                  : t("status.pending")} — {oldEmail}
              </span>
            </div>
            <div className="flex items-center gap-2">
              {showNewConfirmed ? (
                <CheckCircle2 className="size-4 text-green-500" />
              ) : (
                <Clock className="size-4 text-amber-500" />
              )}
              <span className="text-sm text-muted-foreground">
                {showNewConfirmed
                  ? t("status.confirmed")
                  : t("status.pending")} — {newEmail}
              </span>
            </div>
          </div>

          {/* Expiration notice */}
          <Text size="caption">
            {t("expiration", { time: timeRemaining })}
          </Text>
        </BaseCardContent>
      </BaseCard>

      {/* Action buttons */}
      <div className="flex flex-wrap gap-3">
        <Button
          onClick={handleResend}
          disabled={isResendDisabled}
          variant="outline"
          size="sm"
        >
          {isResending ? (
            <Spinner size="sm" className="mr-2" />
          ) : (
            <RefreshCw className="size-4 mr-2" />
          )}
          {resendCooldown > 0
            ? `${t("actions.resend")} (${resendCooldown}s)`
            : t("actions.resend")}
        </Button>
        <Button
          onClick={handleVerify}
          disabled={isAnyLoading}
          variant="default"
          size="sm"
        >
          {isVerifying ? (
            <Spinner size="sm" className="mr-2" />
          ) : (
            <CheckCircle2 className="size-4 mr-2" />
          )}
          {t("actions.verify")}
        </Button>
        <Button
          onClick={handleCancel}
          disabled={isAnyLoading}
          variant="ghost"
          size="sm"
        >
          {isCancelling && <Spinner size="sm" className="mr-2" />}
          {t("actions.cancel")}
        </Button>
      </div>
    </div>
  );
}
