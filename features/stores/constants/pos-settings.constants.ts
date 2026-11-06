// PREORDER excluido — ver docs/inventory-sale-deduction.md hallazgo 3. No tiene sentido ofrecerlo
// como modo por defecto si no puede elegirse en el checkout (features/sales/constants/checkout-form.ts).
// QUOTE (presupuesto) se quitó — ver el comentario de ALL_CHECKOUT_MODES en ese mismo archivo.
export const POS_CHECKOUT_MODES = ['PAID', 'UNPAID', 'RESERVED'] as const;
export const POS_FULFILLMENT_TYPES = ['PICKUP', 'DELIVERY'] as const;
export const POS_CUSTOMER_REQUIREMENTS = ['NONE', 'OPTIONAL', 'REQUIRED'] as const;
export const POS_NOTES_REQUIREMENTS = ['NONE', 'OPTIONAL', 'REQUIRED'] as const;

export const POS_DISPLAY_ITEMS = [
    { key: 'showProductCost', tKey: 'display.showCost' },
] as const;
