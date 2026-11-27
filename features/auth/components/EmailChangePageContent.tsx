import { getTranslations } from "next-intl/server";

import { EmailChangeForm } from "@/features/auth/components/EmailChangeForm";
import { EmailChangePendingStatus } from "@/features/auth/components/EmailChangePendingStatus";
import {
  findActiveEmailChangeRequestData,
  updateEmailChangeRequestData,
  updateUserData,
} from "@/features/auth/data";
import { requireAuth } from "@/features/auth/utils";
import { Text } from "@/features/global/components/typography/text/text";
import { ACTIVITY_ACTIONS, ENTITY_TYPES } from "@/features/global/constants/activity-log.constants";
import { insertActivityLog } from "@/features/global/data/insert-activity-log.data";

/**
 * EmailChangePageContent Component
 *
 * Async server component that determines which email change UI to show based
 * on whether the user has an active (pending) email change request.
 *
 * Auto-completion detection is done inline using data functions (not a server
 * action) to avoid calling revalidatePath during render, which Next.js forbids.
 *
 * Renders:
 * - EmailChangeForm when no active request exists
 * - EmailChangePendingStatus when a pending request is found
 */
export async function EmailChangePageContent() {
  const { authUser, dbUser } = await requireAuth();
  const t = await getTranslations("auth.security.email");

  const activeRequest = await findActiveEmailChangeRequestData(dbUser.id);

  // Inline auto-completion: if both emails were confirmed before revisiting the
  // page, sync the DB state now without going through a server action.
  if (activeRequest) {
    const isComplete =
      authUser.email === activeRequest.newEmail && !authUser.new_email;

    if (isComplete) {
      const now = new Date();
      await updateEmailChangeRequestData(activeRequest.id, {
        completed: true,
        completedAt: now,
        oldEmailConfirmed: true,
        oldEmailConfirmedAt: now,
        newEmailConfirmed: true,
        newEmailConfirmedAt: now,
      });
      await updateUserData(dbUser.id, { email: activeRequest.newEmail });
      insertActivityLog({
        userId: dbUser.id,
        action: ACTIVITY_ACTIONS.EMAIL_CHANGE_COMPLETED,
        entityType: ENTITY_TYPES.USER,
        entityId: dbUser.id,
      }).catch((e) => console.error("[EmailChangePageContent] Log error:", e));
    }
  }

  // Re-fetch after potential auto-completion
  const currentRequest = await findActiveEmailChangeRequestData(dbUser.id);

  return (
    <div className="space-y-6">
      <div className="space-y-1">
        <h2 className="text-lg font-semibold">{t("title")}</h2>
        <Text size="xs">{t("description")}</Text>
      </div>
      <div className="max-w-md">
        {currentRequest ? (
          <EmailChangePendingStatus
            oldEmail={currentRequest.oldEmail}
            newEmail={currentRequest.newEmail}
            expiresAt={currentRequest.expiresAt.toISOString()}
            createdAt={currentRequest.createdAt.toISOString()}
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
