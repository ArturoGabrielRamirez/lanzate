import type {
  CreateProductOption,
  CreateProductVariantForm,
} from '@/features/products/types/create-product-form.types';

/** What the merchant picked for one option when adding a single variant. */
export interface VariantSelection {
  optionId: string;
  /** An existing value of the option. */
  valueId?: string;
  /** A value that is not in the option yet: it is added to it. */
  newValue?: string;
}

/** The part of the form state that adding a single variant reads and writes. */
export interface AddVariantState {
  options: CreateProductOption[];
  variants: CreateProductVariantForm[];
  removedCombinations: string[];
}

export type AddVariantFailure =
  /** An option has no value picked (or the picked one is not in it). */
  | 'incomplete'
  /** The typed new value is empty. */
  | 'empty-value'
  /** That combination is already a variant of the product. */
  | 'duplicate';

export type AddVariantResult =
  | { ok: true; state: AddVariantState; added: CreateProductVariantForm }
  | { ok: false; reason: AddVariantFailure };
