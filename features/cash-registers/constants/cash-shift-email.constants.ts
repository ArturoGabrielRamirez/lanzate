import type { CashMovementCategory, CashMovementType, CashShiftCloseKind, OrderPaymentMethod } from '@prisma/client';

/**
 * Spanish labels of the closing receipt mail (stage 15, spec §4.13). Like the
 * other mails of the app (`features/global/components/email-templates/`), it
 * is not translated per user: the text is fixed Spanish, so these live here
 * and not in `messages/*.json`.
 */
export const CASH_EMAIL_PAYMENT_METHOD_LABELS: Readonly<Record<OrderPaymentMethod, string>> = {
  CASH: 'Efectivo',
  CARD: 'Tarjeta',
  TRANSFER: 'Transferencia',
  MERCADOPAGO: 'MercadoPago',
  OTHER: 'Otro',
  ACCOUNT: 'Cuenta',
};

export const CASH_EMAIL_MOVEMENT_TYPE_LABELS: Readonly<Record<CashMovementType, string>> = {
  INCOME: 'Ingreso',
  EXPENSE: 'Egreso',
};

export const CASH_EMAIL_MOVEMENT_CATEGORY_LABELS: Readonly<Record<CashMovementCategory, string>> = {
  SUPPLIER_PAYMENT: 'Pago a proveedor',
  STORE_EXPENSE: 'Gastos del local',
  SALARY_ADVANCE: 'Adelanto de sueldo',
  OWNER_WITHDRAWAL: 'Retiro del dueño',
  CLOSING_WITHDRAWAL: 'Retiro de cierre',
  OTHER_EXPENSE: 'Otro egreso',
  CHANGE_FUND: 'Ingreso de cambio',
  OWNER_CONTRIBUTION: 'Aporte del dueño',
  SUPPLIER_REFUND: 'Devolución de proveedor',
  OTHER_INCOME: 'Otro ingreso',
};

export const CASH_EMAIL_CLOSE_KIND_LABELS: Readonly<Partial<Record<CashShiftCloseKind, string>>> = {
  AUTO_EMPLOYEE_DEACTIVATED: 'Cerrado sin conteo: la persona dejó de ser empleada de la tienda.',
  AUTO_PERMISSION_REMOVED: 'Cerrado sin conteo: se le quitó el permiso "Operar caja".',
  AUTO_STORE_CLOSED: 'Cerrado sin conteo: la tienda se cerró.',
};

/** Text shown when the cashier or the closer has no name on record. */
export const CASH_EMAIL_UNKNOWN_PERSON = 'Sin nombre';

/** Suffix of a payment method line the close verified against Mercado Pago. */
export const CASH_EMAIL_MP_VERIFIED_SUFFIX = ' (verificado por MP)';

/** Shown where a figure is missing (the close was not counted). */
export const CASH_EMAIL_NO_VALUE = '—';

/** Shown as the counted cash when nobody counted (an automatic close). */
export const CASH_EMAIL_NOT_COUNTED = 'Sin conteo';

/** Section titles of the closing receipt mail. */
export const CASH_EMAIL_SECTION_TITLES = {
  shift: 'Turno',
  methods: 'Ventas y cobros por método',
  cashRefunds: 'Devoluciones en efectivo',
  movements: 'Movimientos',
  cash: 'Efectivo',
  pendingSupplierPayments: 'Pagos a proveedores pendientes',
} as const;

/** Row labels of the closing receipt mail. */
export const CASH_EMAIL_ROW_LABELS = {
  cashier: 'Cajero',
  openedAt: 'Apertura',
  closedAt: 'Cierre',
  closedBy: 'Cerrado por',
  closeKind: 'Tipo de cierre',
  openingCash: 'Efectivo inicial',
  collections: 'Cobros',
  movements: 'Movimientos',
  expectedCash: 'Efectivo esperado',
  countedCash: 'Efectivo contado',
  difference: 'Diferencia',
  differenceReason: 'Motivo de la diferencia',
  withdrawal: 'Retiro',
  leftInRegister: 'Quedó en la caja',
  cashRefundsTotal: 'Total',
} as const;

/** What a section says when it has nothing to list. */
export const CASH_EMAIL_EMPTY_TEXTS = {
  collections: 'No hubo cobros en este turno.',
  movements: 'No hubo movimientos en este turno.',
} as const;
