export function calculateShippingCost(
    subtotal: number,
    fulfillmentType: string,
    shippingFlatRate: number | null | undefined,
    shippingFreeAbove: number | null | undefined,
): number {
    if (fulfillmentType !== 'DELIVERY') return 0;
    if (!shippingFlatRate) return 0;
    if (shippingFreeAbove != null && subtotal >= shippingFreeAbove) return 0;
    return shippingFlatRate;
}
