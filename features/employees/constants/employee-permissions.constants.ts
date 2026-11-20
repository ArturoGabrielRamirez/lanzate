import type { BadgeVariant } from '@/features/global/types/badge.types';

export const PERMISSION_LABELS: Record<string, string> = {
  can_create_orders: 'Crear órdenes',
  can_update_orders: 'Modificar y cancelar órdenes',
  can_create_products: 'Crear productos',
  can_update_products: 'Editar y eliminar productos',
  can_manage_stock: 'Gestionar stock y vencimientos',
  can_approve_batch_adjustments: 'Aprobar ajustes de lotes y holds de crédito',
  can_process_refunds: 'Procesar reembolsos',
  can_view_reports: 'Ver reportes y estadísticas',
  can_manage_employees: 'Gestionar empleados',
  can_manage_branches: 'Gestionar sucursales',
  can_manage_store: 'Configuración general de tienda',
  can_manage_promotions: 'Gestionar campañas y promociones',
  // Cash registers (agent-os/specs/2026-11-10-cajas)
  can_operate_cash_register: 'Operar caja',
  can_record_cash_movements: 'Movimientos de caja',
  can_supervise_cash_registers: 'Supervisar cajas',
};

export const PERMISSION_KEYS = Object.keys(PERMISSION_LABELS);

/** The three cash-register permissions, hidden in the dialogs when the store doesn't have cash registers (spec §4.18). */
export const CASH_PERMISSION_KEYS = [
  'can_operate_cash_register',
  'can_record_cash_movements',
  'can_supervise_cash_registers',
] as const;

export const ROLE_LABELS: Record<string, string> = {
  MANAGER: 'Encargado',
  EMPLOYEE: 'Empleado',
};

export const ROLE_BADGE_VARIANTS: Record<string, BadgeVariant> = {
  MANAGER: 'info',
  EMPLOYEE: 'muted',
};

export const INVITATION_EXPIRY_DAYS = 7;

export const EMPLOYEE_LIMIT_REACHED = 'EMPLOYEE_LIMIT_REACHED';

export const EMPLOYEE_UNKNOWN_NAME_FALLBACK = 'Alguien';
