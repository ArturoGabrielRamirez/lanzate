"use client";

import { useFormContext } from "react-hook-form";

import { Button } from "@/features/global/components/button/button";

/**
 * Save area of a security card (password, email): the submit button of the surrounding `Form`,
 * drawn in the footer slot of `SettingsSection`. It stays disabled until the form has changes and
 * is valid, so an empty or invalid form cannot be sent.
 */
export function SecurityFormFooter({ submitLabel }: { submitLabel: string }) {
  const {
    formState: { isDirty, isValid, isSubmitting },
  } = useFormContext();

  return (
    <div className="flex justify-end p-3">
      <Button
        type="submit"
        size="sm"
        disabled={!isDirty || !isValid || isSubmitting}
        isLoading={isSubmitting}
        data-settings-save
      >
        {submitLabel}
      </Button>
    </div>
  );
}
