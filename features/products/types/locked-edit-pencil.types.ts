/** Where the button of a locked pencil leads: one section of the edit dialog of the product. */
export interface LockedEditPencilAction {
  label: string;
  productId: string;
  storeId: string;
  subdomain: string;
  canManageStock: boolean;
  /** Step of the product form that opens (see PRODUCT_FORM_STEPS). */
  section: number;
}

export interface LockedEditPencilProps {
  /** Heading of the panel. */
  title: string;
  /** Why the value cannot be edited from here. */
  description: string;
  /** Without it the panel only explains (the user cannot do anything about it). */
  action?: LockedEditPencilAction;
}
