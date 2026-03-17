import { getTranslations } from "next-intl/server";

import { handleCheckEmailChangeStatusAction } from "@/features/auth/actions/handle-check-email-change-status.action";
import { EmailChangeForm } from "@/features/auth/components/EmailChangeForm";
import { EmailChangePendingStatus } from "@/features/auth/components/EmailChangePendingStatus";
import { findActiveEmailChangeRequestData } from "@/features/auth/data";
import { requireAuth } from "@/features/auth/utils";

/**
 * EmailChangePageContent Component
 *
 * Async server component that determines which email change UI to show based
 * on whether the user has an active (pending) email change request.
 *
 * On page load it also runs completion detection — if both Supabase confirmation
 * emails were clicked before the user visits this page, the request is
 * auto-completed and the form is shown directly.
 *
 * Renders:
 * - EmailChangeForm when no active request exists
 * - EmailChangePendingStatus when a pending request is found (passes oldEmail,
 *   newEmail, expiresAt, oldEmailConfirmed, newEmailConfirmed from the DB record)
 */
export async function EmailChangePageContent() {
  const { authUser, dbUser } = await requireAuth();
  const t = await getTranslations("auth.security.email");

  // Auto-detect completion on page load (handles the case where user confirms
  // both emails before revisiting this page)
  const activeRequest = await findActiveEmailChangeRequestData(dbUser.id);

  if (activeRequest) {
    // Attempt auto-completion in case both emails were already confirmed
    await handleCheckEmailChangeStatusAction();
  }

  // Re-fetch after potential auto-completion to get the updated state
  const currentRequest = await findActiveEmailChangeRequestData(dbUser.id);

  return (
    <div className="space-y-6">
      <div className="space-y-1">
        <h2 className="text-lg font-semibold">{t("title")}</h2>
        <p className="text-sm text-muted-foreground">{t("description")}</p>
      </div>
      <div className="max-w-md">
        {currentRequest ? (
          <EmailChangePendingStatus
            oldEmail={currentRequest.oldEmail}
            newEmail={currentRequest.newEmail}
            expiresAt={currentRequest.expiresAt.toISOString()}
            oldEmailConfirmed={currentRequest.oldEmailConfirmed}
            newEmailConfirmed={currentRequest.newEmailConfirmed}
          />
        ) : (
          <EmailChangeForm />
        )}
      </div>
    </div>
  );
}
