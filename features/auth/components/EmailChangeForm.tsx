"use client";

import { yupResolver } from "@hookform/resolvers/yup";
import { LockIcon, Mail } from "lucide-react";
import { useTranslations } from "next-intl";

import { handleRequestEmailChangeAction } from "@/features/auth/actions/handle-request-email-change.action";
import {
  createEmailChangeSchema,
  type EmailChangeInput,
} from "@/features/auth/schemas/schemaFactory";
import { Form } from "@/features/global/components/form";
import { InputField } from "@/features/global/components/form";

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
export function EmailChangeForm() {
  const tForm = useTranslations("auth.security.email.form");

  const emailChangeSchema = createEmailChangeSchema();

  return (
    <Form<EmailChangeInput>
      resolver={yupResolver(emailChangeSchema)}
      formAction={handleRequestEmailChangeAction}
      successMessage={tForm("messages.success")}
      loadingMessage={tForm("messages.loading")}
      contentButton={tForm("actions.submit")}
      className="flex flex-col gap-4 w-full"
      resetOnSuccess={true}
    >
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
    </Form>
  );
}
