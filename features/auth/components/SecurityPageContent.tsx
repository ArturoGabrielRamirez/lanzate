"use client";

import { useTranslations } from "next-intl";

import { ChangePasswordForm } from "@/features/auth/components/ChangePasswordForm";
import { SetupPasswordForm } from "@/features/auth/components/SetupPasswordForm";

interface SecurityPageContentProps {
  hasPasswordIdentity: boolean;
}

/**
 * SecurityPageContent Component
 *
 * A thin client wrapper that detects which password management form to show
 * based on the user's identity type (email/password vs OAuth-only).
 *
 * Props:
 * - hasPasswordIdentity: determined server-side; true when the user has an email
 *   identity in Supabase (email/password login), false for OAuth-only users
 *
 * Renders:
 * - ChangePasswordForm when hasPasswordIdentity is true
 * - SetupPasswordForm when hasPasswordIdentity is false
 *
 * @example
 * ```tsx
 * // Used in the security page server component
 * <SecurityPageContent hasPasswordIdentity={hasPasswordIdentity} />
 * ```
 */
export function SecurityPageContent({ hasPasswordIdentity }: SecurityPageContentProps) {
  const t = useTranslations("auth.security");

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
