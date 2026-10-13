"use client";

import { yupResolver } from "@hookform/resolvers/yup";
import { LockIcon, MailIcon } from "lucide-react";
import { useTranslations } from "next-intl";

import { handleSignupAction } from "@/features/auth/actions/handle-signup.action";
import { createSignupSchema, type SignupInput } from "@/features/auth/schemas/schemaFactory";
import type { SignupFormProps } from "@/features/auth/types/components";
import { Form } from "@/features/global/components/form";
import { InputField } from "@/features/global/components/form";

/**
 * SignupForm Component
 *
 * A client-side form component for user registration with email and password.
 * Integrates with the global Form wrapper and InputField components for
 * consistent styling, validation, and error handling.
 *
 * Features:
 * - Email and password fields with confirm password validation
 * - Integration with React Hook Form via Form wrapper
 * - Yup schema validation for email format and password strength
 * - Password visibility toggle for password fields
 * - Inline validation error display
 * - Loading states during submission with disabled button
 * - Success redirect to /signup/confirmation
 * - Toast notifications for success/error feedback
 * - Full internationalization support (Spanish and English)
 * - Optional defaultEmail pre-fill from ?email= query param (sanitized server-side)
 *
 * @example
 * ```tsx
 * import { SignupForm } from '@/features/auth/components/SignupForm';
 *
 * export function SignupPage() {
 *   return (
 *     <div>
 *       <h1>Create Account</h1>
 *       <SignupForm defaultEmail="buyer@example.com" />
 *     </div>
 *   );
 * }
 * ```
 */
export function SignupForm({ defaultEmail, redirectTo, submitButtonClassName }: SignupFormProps) {
  const tForm = useTranslations("auth.signup.form");

  const signupSchema = createSignupSchema();

  return (
    <Form<SignupInput>
      resolver={yupResolver(signupSchema)}
      formAction={(data) => handleSignupAction(data, redirectTo)}
      successRedirect="/signup/confirmation"
      successMessage={tForm("messages.success")}
      loadingMessage={tForm("messages.loading")}
      contentButton={tForm("actions.submit")}
      className="flex flex-col gap-4 w-full"
      submitButtonClassName={submitButtonClassName}
      resetOnSuccess={false}
      defaultValues={{ email: defaultEmail ?? '' }}
    >
      <InputField
        name="email"
        label={tForm("fields.email.label")}
        placeholder={tForm("fields.email.placeholder")}
        type="email"
        startIcon={<MailIcon />}
        className="bg-input"
        tooltip={tForm("fields.email.tooltip")}
        isRequired
      />
      <InputField
        name="password"
        label={tForm("fields.password.label")}
        placeholder={tForm("fields.password.placeholder")}
        type="password"
        startIcon={<LockIcon />}
        className="bg-input"
        tooltip={tForm("fields.password.tooltip")}
        isRequired
      />
      <InputField
        name="confirmPassword"
        label={tForm("fields.confirmPassword.label")}
        placeholder={tForm("fields.confirmPassword.placeholder")}
        type="password"
        startIcon={<LockIcon />}
        className="bg-input"
        tooltip={tForm("fields.confirmPassword.tooltip")}
        isRequired
      />
    </Form>
  );
}
