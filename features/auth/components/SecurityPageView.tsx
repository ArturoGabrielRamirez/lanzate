"use client";

import { useTranslations } from "next-intl";

import { ChangePasswordForm } from "@/features/auth/components/ChangePasswordForm";
import { SetupPasswordForm } from "@/features/auth/components/SetupPasswordForm";
import type { SecurityPageViewProps } from "@/features/auth/types/components";
import { Text } from "@/features/global/components/typography/text/text";

/**
 * SecurityPageView Component
 *
 * Presentational client component that renders the security page heading,
 * description, and the appropriate password form based on the user's
 * identity type.
 *
 * Renders:
 * - ChangePasswordForm when the user has a password identity
 * - SetupPasswordForm when the user is OAuth-only and has never set a password
 *
 * Kept separate from SecurityPageContent so it can be rendered directly
 * in tests without mocking server-only utilities.
 */
export function SecurityPageView({ hasPasswordIdentity }: SecurityPageViewProps) {
  const t = useTranslations("auth.security");

  return (
    <div className="space-y-6">
      <div className="space-y-1">
        <h2 className="text-lg font-semibold">{t("title")}</h2>
        <Text size="xs">
          {hasPasswordIdentity
            ? t("changePassword.description")
            : t("setupPassword.description")}
        </Text>
      </div>
      <div className="max-w-md">
        {hasPasswordIdentity ? <ChangePasswordForm /> : <SetupPasswordForm />}
      </div>
    </div>
  );
}
