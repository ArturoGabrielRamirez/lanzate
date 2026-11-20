/**
 * Employee Permission Defaults
 *
 * Maps each StoreEmployeeRole to its default permission set.
 * Used to pre-populate permission checkboxes in the invite form
 * when the user selects a role. Defaults remain editable.
 *
 * MANAGER — all 15 permissions ON
 * EMPLOYEE — can_create_orders, can_update_orders, can_operate_cash_register and
 * can_record_cash_movements ON; can_supervise_cash_registers OFF (spec §4.18, P5 (a))
 */

import { StoreEmployeeRole } from '@prisma/client';

import type { StoreEmployeePermissions } from '@/features/employees/types/employee.types';


export const EMPLOYEE_PERMISSION_DEFAULTS: Record<StoreEmployeeRole, StoreEmployeePermissions> = {
  [StoreEmployeeRole.MANAGER]: {
    can_create_orders: true,
    can_update_orders: true,
    can_create_products: true,
    can_update_products: true,
    can_manage_stock: true,
    can_approve_batch_adjustments: true,
    can_process_refunds: true,
    can_view_reports: true,
    can_manage_employees: true,
    can_manage_branches: true,
    can_manage_store: true,
    can_manage_promotions: true,
    can_operate_cash_register: true,
    can_record_cash_movements: true,
    can_supervise_cash_registers: true,
  },
  [StoreEmployeeRole.EMPLOYEE]: {
    can_create_orders: true,
    can_update_orders: true,
    can_create_products: false,
    can_update_products: false,
    can_manage_stock: false,
    can_approve_batch_adjustments: false,
    can_process_refunds: false,
    can_view_reports: false,
    can_manage_employees: false,
    can_manage_branches: false,
    can_manage_store: false,
    can_manage_promotions: false,
    can_operate_cash_register: true,
    can_record_cash_movements: true,
    can_supervise_cash_registers: false,
  },
} as const;
