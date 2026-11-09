export interface VariantPriceInlineEditProps {
  variantId: string;
  storeId: string;
  price: number;
  /** The user can edit products: without it the price is only shown. */
  canEdit: boolean;
  /** Without `canEdit`, draw a grey pencil that says why instead of only the price (the product detail). */
  explainLocked?: boolean;
  /** `large` for the price in the header of the phone row. */
  size?: 'default' | 'large';
}
