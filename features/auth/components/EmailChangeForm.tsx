"use client";

import { yupResolver } from "@hookform/resolvers/yup";
import { LockIcon, Mail } from "lucide-react";
import { useTranslations } from "next-intl";

import { handleRequestEmailChangeAction } from "@/features/auth/actions/handle-request-email-change.action";
import { SecurityFormFooter } from "@/features/auth/components/security-form-footer";
import {
  createEmailChangeSchema,
  type EmailChangeInput,
} from "@/features/auth/schemas/schemaFactory";
import type { EmailChangeFormProps } from "@/features/auth/types/components";
import { Badge } from "@/features/global/components/badge/badge";
import { Form } from "@/features/global/components/form";
import { InputField } from "@/features/global/components/form";
import { Item } from "@/features/global/components/item/item";
import { SettingsSection } from "@/features/global/components/settings-section";

/**
 * EmailChangeForm Component
 *
 * A client-side form for authenticated users to request an email address change.
 * Requires the current password for reauthentication before triggering the
 * Supabase dual-confirmation email change flow.
 *
 * Features:
 * - Two fields: new email address and current password
 * - Current password is only for reauthentication, not modified
 * - New email must differ from the current email (validated server-side)
 * - Resets on success
 * - Full internationalization support
 *
 * @example
 * ```tsx
 * import { EmailChangeForm } from '@/features/auth/components/EmailChangeForm';
 *
 * export function EmailPage() {
 *   return <EmailChangeForm />;
 * }
 * ```
 */
export function EmailChangeForm({ currentEmail, emailVerified }: EmailChangeFormProps) {
  const tForm = useTranslations("auth.security.email.form");
  const tEmail = useTranslations("auth.security.email");
  const tDetails = useTranslations("auth.accountDetails");

  const emailChangeSchema = createEmailChangeSchema();

  return (
    <Form<EmailChangeInput>
      resolver={yupResolver(emailChangeSchema)}
      formAction={handleRequestEmailChangeAction}
      successMessage={tForm("messages.success")}
      loadingMessage={tForm("messages.loading")}
      submitButton={false}
      className="contents"
      resetOnSuccess={true}
    >
      <SettingsSection
        tag={tEmail("tag")}
        title={tEmail("title")}
        description={tEmail("description")}
        footer={<SecurityFormFooter submitLabel={tForm("actions.submit")} />}
      >
        <Item
          variant="ghost"
          rounded="none"
          padding="none"
          size="sm"
          icon={<Mail />}
          iconVariant="primary" iconSize="xs" iconRounded="control"
          label={tEmail("current")}
          description={currentEmail}
          suffix={
            <Badge variant={emailVerified ? "success" : "warning"}>
              {emailVerified ? tDetails("emailVerified") : tDetails("emailUnverified")}
            </Badge>
          }
        />
        <div className="grid grid-cols-1 gap-4 py-2 md:grid-cols-2">
          <InputField
            name="newEmail"
            label={tForm("fields.newEmail.label")}
            placeholder={tForm("fields.newEmail.placeholder")}
            type="email"
            startIcon={<Mail className="h-4 w-4" />}
            tooltip={tForm("fields.newEmail.tooltip")}
            isRequired
          />
          <InputField
            name="currentPassword"
            label={tForm("fields.currentPassword.label")}
            placeholder={tForm("fields.currentPassword.placeholder")}
            type="password"
            startIcon={<LockIcon className="h-4 w-4" />}
            tooltip={tForm("fields.currentPassword.tooltip")}
            isRequired
          />
        </div>
      </SettingsSection>
    </Form>
  );
}
