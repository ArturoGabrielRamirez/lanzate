export const POS_CHECKOUT_MODES = ['PAID', 'UNPAID', 'RESERVED', 'PREORDER', 'QUOTE'] as const;
export const POS_FULFILLMENT_TYPES = ['PICKUP', 'DELIVERY'] as const;
export const POS_CUSTOMER_REQUIREMENTS = ['NONE', 'OPTIONAL', 'REQUIRED'] as const;
export const POS_NOTES_REQUIREMENTS = ['NONE', 'OPTIONAL', 'REQUIRED'] as const;

export const POS_DISPLAY_ITEMS = [
    { key: 'showProductCost', tKey: 'display.showCost' },
    { key: 'roundTotals', tKey: 'display.roundTotals' },
] as const;
