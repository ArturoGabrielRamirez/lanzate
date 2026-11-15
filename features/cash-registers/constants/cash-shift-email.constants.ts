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
