import { getTranslations } from "next-intl/server";

import { ChangePasswordForm } from "@/features/auth/components/ChangePasswordForm";
import { SetupPasswordForm } from "@/features/auth/components/SetupPasswordForm";
import { requireAuth } from "@/features/auth/utils";

/**
 * SecurityPageContent Component
 *
 * Async server component that detects which password management form to show
 * based on the authenticated user's identity type.
 *
 * Fetches auth state internally so the parent page can wrap it in a Suspense
 * boundary with a skeleton loader.
 *
 * Renders:
 * - ChangePasswordForm when the user has a password (email/password login or previously set up)
 * - SetupPasswordForm when the user is OAuth-only and has never set a password
 */
export async function SecurityPageContent() {
  const { authUser } = await requireAuth();
  const t = await getTranslations("auth.security");

  const hasPasswordIdentity =
    authUser.user_metadata?.has_password === true ||
    (authUser.identities?.some((identity) => identity.provider === "email") ?? false);

  return (
    <div className="space-y-6">
      <div className="space-y-1">
        <h2 className="text-lg font-semibold">{t("title")}</h2>
        <p className="text-sm text-muted-foreground">
          {hasPasswordIdentity
            ? t("changePassword.description")
            : t("setupPassword.description")}
        </p>
      </div>
      <div className="max-w-md">
        {hasPasswordIdentity ? <ChangePasswordForm /> : <SetupPasswordForm />}
      </div>
    </div>
  );
}
