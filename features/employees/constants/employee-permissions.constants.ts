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
};

export const PERMISSION_KEYS = Object.keys(PERMISSION_LABELS);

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
