"use client";

import { useEffect, useRef } from "react";

import type { UseOpenAtStepOptions } from "@/features/global/types";

/**
 * useOpenAtStep
 *
 * Shared entry-point logic for multi-step edit dialogs (EditBranchForm,
 * EditProductForm, ...): opens the form's internal provider dialog on mount
 * and, when `initialStep` is a valid step number, jumps directly to it —
 * this is what lets a "Set up" / edit button deep-link into a specific step
 * instead of always landing on step 1.
 *
 * Also syncs the provider's `isOpen` back to the entry point's own dialog
 * state, calling `onClose` when the provider transitions from open to closed.
 *
 * Must be used inside the relevant multi-step form provider, since it reads
 * `isOpen`/`openDialog`/`setStep` from that provider's context.
 */
export function useOpenAtStep({
  isOpen,
  openDialog,
  setStep,
  initialStep,
  totalSteps,
  onClose,
}: UseOpenAtStepOptions) {
  const hasOpenedRef = useRef(false);

  useEffect(() => {
    openDialog();

    if (
      initialStep !== undefined &&
      initialStep >= 1 &&
      initialStep <= totalSteps
    ) {
      setStep(initialStep);
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  useEffect(() => {
    if (isOpen) {
      hasOpenedRef.current = true;
    } else if (hasOpenedRef.current) {
      onClose();
    }
  }, [isOpen, onClose]);
}
