/**
 * Employee Permission Defaults
 *
 * Maps each StoreEmployeeRole to its default permission set.
 * Used to pre-populate permission checkboxes in the invite form
 * when the user selects a role. Defaults remain editable.
 *
 * MANAGER — all 11 permissions ON
 * EMPLOYEE — only can_create_orders and can_update_orders ON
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
    can_approve_batch_adjustments: true,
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
    can_approve_batch_adjustments: false,
  },
} as const;
