"use client";

import { ChangePasswordForm } from "@/features/auth/components/ChangePasswordForm";
import { SetupPasswordForm } from "@/features/auth/components/SetupPasswordForm";
import type { SecurityPageViewProps } from "@/features/auth/types/components";

/**
 * SecurityPageView Component
 *
 * Presentational client component that renders the appropriate password card
 * (each form draws its own SettingsSection) based on the user's identity type.
 *
 * Renders:
 * - ChangePasswordForm when the user has a password identity
 * - SetupPasswordForm when the user is OAuth-only and has never set a password
 *
 * Kept separate from SecurityPageContent so it can be rendered directly
 * in tests without mocking server-only utilities.
 */
export function SecurityPageView({ hasPasswordIdentity }: SecurityPageViewProps) {
  return (
    <div className="pt-2">
      {hasPasswordIdentity ? <ChangePasswordForm /> : <SetupPasswordForm />}
    </div>
  );
}
