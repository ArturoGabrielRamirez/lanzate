"use client";

import { CheckCircle2, Clock, Loader2, Mail, RefreshCw } from "lucide-react";
import { useRouter } from "next/navigation";
import { useTranslations } from "next-intl";
import { useTransition } from "react";
import { toast } from "sonner";

import { handleCancelEmailChangeAction } from "@/features/auth/actions/handle-cancel-email-change.action";
import { handleCheckEmailChangeStatusAction } from "@/features/auth/actions/handle-check-email-change-status.action";
import { handleResendEmailChangeAction } from "@/features/auth/actions/handle-resend-email-change.action";
import { AUTH_SUCCESS_MESSAGES } from "@/features/auth/constants";
import type { EmailChangePendingStatusProps } from "@/features/auth/types/components";
import { Button } from "@/features/global/components/button/button";
import { Card, CardContent } from "@/features/shadcn/components/ui/card";

/**
 * EmailChangePendingStatus Component
 *
 * Displays the pending email change state for a user who has submitted a change
 * request but not yet completed both confirmation steps.
 *
 * Shows:
 * - The old and new email addresses involved in the change
 * - Two step indicators reflecting actual confirmation state from the DB record
 * - Time remaining until the request expires
 * - "Reenviar emails" button to resend the confirmation emails
 * - "Verify status" button to manually check if both sides confirmed
 * - "Cancel" button to abort the pending request
 *
 * Uses router.refresh() to re-render the parent server component after actions.
 */
export function EmailChangePendingStatus({
  oldEmail,
  newEmail,
  expiresAt,
  oldEmailConfirmed,
  newEmailConfirmed,
}: EmailChangePendingStatusProps) {
  const t = useTranslations("auth.security.email.pending");
  const tSuccess = useTranslations("auth.success");
  const router = useRouter();
  const [isVerifying, startVerifyTransition] = useTransition();
  const [isCancelling, startCancelTransition] = useTransition();
  const [isResending, startResendTransition] = useTransition();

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

  const isAnyLoading = isVerifying || isCancelling || isResending;

  function handleVerify() {
    startVerifyTransition(async () => {
      const result = await handleCheckEmailChangeStatusAction();

      if (result.hasError) {
        toast.error(result.message);
        return;
      }

      if (result.message === AUTH_SUCCESS_MESSAGES.EMAIL_CHANGE_COMPLETED) {
        toast.success(tSuccess("emailChangeCompleted"));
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
        toast.error(result.message);
        return;
      }

      toast.success(result.message);
    });
  }

  return (
    <div className="space-y-6">
      <div className="space-y-1">
        <h3 className="text-base font-semibold">{t("title")}</h3>
        <p className="text-sm text-muted-foreground">{t("description")}</p>
      </div>

      <Card>
        <CardContent className="pt-6 space-y-4">
          {/* Email addresses involved */}
          <div className="space-y-3">
            <div className="flex items-center gap-3">
              <Mail className="size-4 text-muted-foreground shrink-0" />
              <div>
                <p className="text-xs text-muted-foreground">{t("steps.oldEmail")}</p>
                <p className="text-sm font-medium">{oldEmail}</p>
              </div>
            </div>
            <div className="flex items-center gap-3">
              <Mail className="size-4 text-primary shrink-0" />
              <div>
                <p className="text-xs text-muted-foreground">{t("steps.newEmail")}</p>
                <p className="text-sm font-medium">{newEmail}</p>
              </div>
            </div>
          </div>

          {/* Step indicators — reflect actual confirmation state */}
          <div className="space-y-2 pt-2 border-t">
            <div className="flex items-center gap-2">
              {oldEmailConfirmed ? (
                <CheckCircle2 className="size-4 text-green-500" />
              ) : (
                <Clock className="size-4 text-amber-500" />
              )}
              <span className="text-sm text-muted-foreground">
                {oldEmailConfirmed
                  ? t("status.confirmed")
                  : t("status.pending")} — {oldEmail}
              </span>
            </div>
            <div className="flex items-center gap-2">
              {newEmailConfirmed ? (
                <CheckCircle2 className="size-4 text-green-500" />
              ) : (
                <Clock className="size-4 text-amber-500" />
              )}
              <span className="text-sm text-muted-foreground">
                {newEmailConfirmed
                  ? t("status.confirmed")
                  : t("status.pending")} — {newEmail}
              </span>
            </div>
          </div>

          {/* Expiration notice */}
          <p className="text-xs text-muted-foreground">
            {t("expiration", { time: timeRemaining })}
          </p>
        </CardContent>
      </Card>

      {/* Action buttons */}
      <div className="flex flex-wrap gap-3">
        <Button
          onClick={handleResend}
          disabled={isAnyLoading}
          variant="outline"
          size="sm"
        >
          {isResending ? (
            <Loader2 className="size-4 animate-spin mr-2" />
          ) : (
            <RefreshCw className="size-4 mr-2" />
          )}
          {t("actions.resend")}
        </Button>
        <Button
          onClick={handleVerify}
          disabled={isAnyLoading}
          variant="default"
          size="sm"
        >
          {isVerifying ? (
            <Loader2 className="size-4 animate-spin mr-2" />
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
          {isCancelling && <Loader2 className="size-4 animate-spin mr-2" />}
          {t("actions.cancel")}
        </Button>
      </div>
    </div>
  );
}
