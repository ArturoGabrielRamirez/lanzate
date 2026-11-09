import type { AddVariantState } from '@/features/products/types/add-variant.types';
import type { CreateProductVariantForm } from '@/features/products/types/create-product-form.types';

export interface AddVariantDialogProps {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  /** The options, variants and left-out combinations of the form as they are now. */
  state: AddVariantState;
  /** What the new variant starts with (see generateVariantCombinations). */
  trackInventory: boolean;
  /** Called with the form state after adding the variant, and the variant added. */
  onConfirm: (state: AddVariantState, added: CreateProductVariantForm) => void;
}
