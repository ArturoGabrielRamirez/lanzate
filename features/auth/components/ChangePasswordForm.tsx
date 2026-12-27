"use client";

import { yupResolver } from "@hookform/resolvers/yup";
import { LockIcon } from "lucide-react";
import { useTranslations } from "next-intl";

import { handleChangePasswordAction } from "@/features/auth/actions/handle-change-password.action";
import { SecurityFormFooter } from "@/features/auth/components/security-form-footer";
import {
  createChangePasswordSchema,
  type ChangePasswordInput,
} from "@/features/auth/schemas/schemaFactory";
import { Form } from "@/features/global/components/form";
import { InputField } from "@/features/global/components/form";
import { SettingsSection } from "@/features/global/components/settings-section";
import { Text } from "@/features/global/components/typography/text/text";

/**
 * ChangePasswordForm Component
 *
 * A client-side form for authenticated email/password users to change their password.
 * Requires the current password for reauthentication before applying the update.
 *
 * Features:
 * - Three password fields: current password, new password, confirm new password
 * - Current password has no strength validation (just presence check)
 * - New password enforces strength rules (8+ chars, uppercase, number)
 * - Confirm password must match new password
 * - Resets on success so the user can change it again if needed
 * - Full internationalization support
 *
 * @example
 * ```tsx
 * import { ChangePasswordForm } from '@/features/auth/components/ChangePasswordForm';
 *
 * export function SecurityPage() {
 *   return <ChangePasswordForm />;
 * }
 * ```
 */
export function ChangePasswordForm() {
  const tForm = useTranslations("auth.security.changePassword.form");
  const tSecurity = useTranslations("auth.security");

  const changePasswordSchema = createChangePasswordSchema();

  return (
    <Form<ChangePasswordInput>
      resolver={yupResolver(changePasswordSchema)}
      formAction={handleChangePasswordAction}
      successMessage={tForm("messages.success")}
      loadingMessage={tForm("messages.loading")}
      submitButton={false}
      className="contents"
      resetOnSuccess={true}
    >
      <SettingsSection
        tag={tSecurity("tag")}
        title={tSecurity("title")}
        description={tSecurity("changePassword.description")}
        footer={<SecurityFormFooter submitLabel={tForm("actions.submit")} />}
      >
        <div className="flex flex-col gap-2 py-2">
          <div className="grid grid-cols-1 gap-4 md:grid-cols-3">
            <InputField
              name="currentPassword"
              label={tForm("fields.currentPassword.label")}
              placeholder={tForm("fields.currentPassword.placeholder")}
              type="password"
              startIcon={<LockIcon className="h-4 w-4" />}
              tooltip={tForm("fields.currentPassword.tooltip")}
              isRequired
            />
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
