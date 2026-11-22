"use client";

import { DialogFormFooter } from "@/features/global/components/dialog/dialog-form-footer";
import type { ProductSectionFooterProps } from "@/features/products/types/product-section-footer.types";

/**
 * Footer of the product form when it shows a single section (the pencil of one detail of the
 * product): Cancel and Save, with no steps to walk through.
 */
export function ProductSectionFooter({ onCancel, onSave, saveDisabled, isSubmitting, labels }: ProductSectionFooterProps) {
  return (
    <DialogFormFooter
      submit="save"
      submitLabel={isSubmitting ? labels.saving : labels.save}
      onSubmit={onSave}
      submitDisabled={saveDisabled}
      cancelLabel={labels.cancel}
      onCancel={onCancel}
      isPending={isSubmitting}
    />
  );
}
