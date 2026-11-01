"use client";

import { Button } from "@/features/global/components/button/button";
import { CancelButton } from "@/features/global/components/button/cancel-button";
import type { ProductSectionFooterProps } from "@/features/products/types/product-section-footer.types";

/**
 * Footer of the product form when it shows a single section (the pencil of one detail of the
 * product): Cancel and Save, with no steps to walk through.
 */
export function ProductSectionFooter({ onCancel, onSave, saveDisabled, isSubmitting, labels }: ProductSectionFooterProps) {
  return (
    <div className="flex items-center justify-end gap-2 border-t border-border px-3 py-3">
      <CancelButton variant="outline" label={labels.cancel} onClick={onCancel} disabled={isSubmitting} />
      <Button onClick={onSave} disabled={saveDisabled} isLoading={isSubmitting}>
        {isSubmitting ? labels.saving : labels.save}
      </Button>
    </div>
  );
}
