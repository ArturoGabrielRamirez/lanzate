"use client";

import { yupResolver } from "@hookform/resolvers/yup";
import { LockIcon } from "lucide-react";
import { useRouter } from "next/navigation";
import { useTranslations } from "next-intl";

import { handleSetupPasswordAction } from "@/features/auth/actions/handle-setup-password.action";
import { SecurityFormFooter } from "@/features/auth/components/security-form-footer";
import {
  createResetPasswordSchema,
  type ResetPasswordInput,
} from "@/features/auth/schemas/schemaFactory";
import { Form } from "@/features/global/components/form";
import { InputField } from "@/features/global/components/form";
import { SettingsSection } from "@/features/global/components/settings-section";
import { Text } from "@/features/global/components/typography/text/text";

/**
 * SetupPasswordForm Component
 *
 * A client-side form for OAuth-only users (e.g. Google) to set up a password
 * for the first time, enabling email+password login alongside their OAuth provider.
 *
 * Features:
 * - Two password fields: new password, confirm new password
 * - Password enforces strength rules (8+ chars, uppercase, number)
 * - No current password field since the user has never set one
 * - Resets on success
 * - Full internationalization support
 *
 * @example
 * ```tsx
 * import { SetupPasswordForm } from '@/features/auth/components/SetupPasswordForm';
 *
 * export function SecurityPage() {
 *   return <SetupPasswordForm />;
 * }
 * ```
 */
export function SetupPasswordForm() {
  const tForm = useTranslations("auth.security.setupPassword.form");
  const tSecurity = useTranslations("auth.security");
  const router = useRouter();

  const setupPasswordSchema = createResetPasswordSchema();

  return (
    <Form<ResetPasswordInput>
      resolver={yupResolver(setupPasswordSchema)}
      formAction={handleSetupPasswordAction}
      successMessage={tForm("messages.success")}
      loadingMessage={tForm("messages.loading")}
      submitButton={false}
      className="contents"
      resetOnSuccess={true}
      onSuccess={() => router.refresh()}
    >
      <SettingsSection
        tag={tSecurity("tag")}
        title={tSecurity("title")}
        description={tSecurity("setupPassword.description")}
        footer={<SecurityFormFooter submitLabel={tForm("actions.submit")} />}
      >
        <div className="flex flex-col gap-2 py-2">
          <div className="grid grid-cols-1 gap-4 md:grid-cols-2">
            <InputField
              name="password"
              label={tForm("fields.password.label")}
              placeholder={tForm("fields.password.placeholder")}
              type="password"
              startIcon={<LockIcon className="h-4 w-4" />}
              tooltip={tForm("fields.password.tooltip")}
              isRequired
            />
            <InputField
              name="confirmPassword"
              label={tForm("fields.confirmPassword.label")}
              placeholder={tForm("fields.confirmPassword.placeholder")}
              type="password"
              startIcon={<LockIcon className="h-4 w-4" />}
              tooltip={tForm("fields.confirmPassword.tooltip")}
              isRequired
            />
          </div>
          <Text size="caption">{tSecurity("passwordRules")}</Text>
        </div>
      </SettingsSection>
    </Form>
  );
}
