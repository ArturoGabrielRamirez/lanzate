"use client";

import { ActionButton } from "@/features/global/components/button/action-button";
import type { CancelButtonProps } from "@/features/global/types/cancel-button.types";

/**
 * Red "Cancel" with an X: the `cancel` ActionButton under its long-standing name (~40 dialogs use
 * it). Inside a global Dialog and without onClick it closes the dialog; it is type="button", so it
 * never sends a form.
 */
export function CancelButton({ variant = "destructive", ...rest }: CancelButtonProps) {
    return <ActionButton action="cancel" variant={variant} {...rest} />;
}
