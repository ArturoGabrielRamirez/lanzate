"use client";

import { yupResolver } from "@hookform/resolvers/yup";
import { LockIcon, MailIcon } from "lucide-react";
import { useTranslations } from "next-intl";
import { useEffect, useState } from "react";

import { getCurrentUserAction } from "@/features/auth/actions/get-current-user.action";
import { updateProfileAction } from "@/features/auth/actions/update-profile.action";
import { createUpdateProfileSchema, type UpdateProfileInput } from "@/features/auth/schemas/schemaFactory";
import { Form } from "@/features/global/components/form";
import { InputField } from "@/features/global/components/form";

/**
 * ProfileEditForm Component
 *
 * A client-side form component for editing user profile information.
 * Allows users to update their email and/or password.
 * Integrates with the global Form wrapper and InputField components for
 * consistent styling, validation, and error handling.
 *
 * Features:
 * - Email and password fields (both optional)
 * - Displays current user email in the email field
 * - Integration with React Hook Form via Form wrapper
 * - Yup schema validation for email format and password strength
 * - Password visibility toggle for password fields
 * - Inline validation error display
 * - Loading states during submission with disabled button
 * - Toast notifications for success/error feedback
 * - At least one field must be updated (enforced by schema)
 * - Full internationalization support (Spanish and English)
 *
 * @example
 * ```tsx
 * import { ProfileEditForm } from '@/features/auth/components/ProfileEditForm';
 *
 * export function ProfilePage() {
 *   return (
 *     <div>
 *       <h1>Edit Profile</h1>
 *       <ProfileEditForm />
 *     </div>
 *   );
 * }
 * ```
 */
interface ProfileEditFormProps {
  email?: string;
  onSuccess?: () => void;
}

export function ProfileEditForm({ email: emailProp, onSuccess }: ProfileEditFormProps = {}) {
  const tForm = useTranslations("auth.profile.form");
  const [currentEmail, setCurrentEmail] = useState<string>(emailProp ?? "");
  const [isLoading, setIsLoading] = useState(!emailProp);

  const updateProfileSchema = createUpdateProfileSchema();

  // Fetch current user data only if email wasn't passed as prop
  useEffect(() => {
    if (emailProp !== undefined) return;

    async function fetchCurrentUser() {
      try {
        const result = await getCurrentUserAction();

        if (!result.hasError && result.payload?.user) {
          setCurrentEmail(result.payload.user.email);
        }
      } catch (error) {
        console.error("Failed to fetch current user:", error);
      } finally {
        setIsLoading(false);
      }
    }

    fetchCurrentUser();
  }, [emailProp]);

  // Show loading state while fetching user data
  if (isLoading) {
    return (
      <div className="flex items-center justify-center p-8">
        <p className="text-muted-foreground">{tForm("messages.loadingData")}</p>
      </div>
    );
  }

  return (
    <Form<UpdateProfileInput>
      resolver={yupResolver<UpdateProfileInput, unknown, UpdateProfileInput>(updateProfileSchema)}
      formAction={updateProfileAction}
      successMessage={tForm("messages.success")}
      loadingMessage={tForm("messages.loading")}
      contentButton={tForm("actions.submit")}
      className="flex flex-col gap-4 w-full"
      resetOnSuccess={false}
      onSuccess={onSuccess}
      defaultValues={{
        email: currentEmail,
        password: "",
        confirmPassword: "",
      }}
    >
      <InputField
        name="email"
        label={tForm("fields.email.label")}
        placeholder={tForm("fields.email.placeholder")}
        type="email"
        startIcon={<MailIcon className="h-4 w-4" />}
        tooltip={tForm("fields.email.tooltip")}
      />
      <InputField
        name="password"
        label={tForm("fields.password.label")}
        placeholder={tForm("fields.password.placeholder")}
        type="password"
        startIcon={<LockIcon className="h-4 w-4" />}
        tooltip={tForm("fields.password.tooltip")}
      />
      <InputField
        name="confirmPassword"
        label={tForm("fields.confirmPassword.label")}
        placeholder={tForm("fields.confirmPassword.placeholder")}
        type="password"
        startIcon={<LockIcon className="h-4 w-4" />}
        tooltip={tForm("fields.confirmPassword.tooltip")}
      />
    </Form>
  );
}
