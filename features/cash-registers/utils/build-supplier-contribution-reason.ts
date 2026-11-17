/**
 * The stored `reason` of the `OWNER_CONTRIBUTION` that assigning a supplier
 * payment with "La plata entra ahora" writes (spec §4.8). Generated data, like
 * `CLOSING_WITHDRAWAL_REASON`, not a UI label.
 */
export function buildSupplierContributionReason(supplierName: string): string {
  return `Aporte para pago a proveedor: ${supplierName}`;
}
