/**
 * Employee Validation Schemas
 *
 * Yup schemas for invite and edit employee forms.
 * Follows the employeeBaseSchema composition pattern.
 */

import * as yup from 'yup';

import { StoreEmployeeRole } from '@/features/employees/types';

const VALID_ROLES = [StoreEmployeeRole.MANAGER, StoreEmployeeRole.EMPLOYEE] as const;

const employeeBaseSchema = {
  role: yup
    .mixed<StoreEmployeeRole>()
    .oneOf(VALID_ROLES, 'Rol inválido')
    .required('El rol es obligatorio'),
  can_create_orders: yup.boolean().required().default(false),
  can_update_orders: yup.boolean().required().default(false),
  can_create_products: yup.boolean().required().default(false),
  can_update_products: yup.boolean().required().default(false),
  can_manage_stock: yup.boolean().required().default(false),
  can_approve_batch_adjustments: yup.boolean().required().default(false),
  can_process_refunds: yup.boolean().required().default(false),
  can_view_reports: yup.boolean().required().default(false),
  can_manage_employees: yup.boolean().required().default(false),
  can_manage_branches: yup.boolean().required().default(false),
  can_manage_store: yup.boolean().required().default(false),
  can_manage_promotions: yup.boolean().required().default(false),
  // Cash registers (agent-os/specs/2026-11-10-cajas, P5 (a))
  can_operate_cash_register: yup.boolean().required().default(true),
  can_record_cash_movements: yup.boolean().required().default(true),
  can_supervise_cash_registers: yup.boolean().required().default(false),
};

export const inviteEmployeeSchema = yup.object({
  email: yup
    .string()
    .email('Ingresá un email válido')
    .required('El email es obligatorio')
    .lowercase()
    .trim(),
  ...employeeBaseSchema,
});

export const editEmployeeSchema = yup.object({
  ...employeeBaseSchema,
  position: yup
    .string()
    .max(100, 'El puesto debe tener menos de 100 caracteres')
    .optional(),
  department: yup
    .string()
    .max(100, 'El departamento debe tener menos de 100 caracteres')
    .optional(),
  salary: yup
    .number()
    .transform((v) => (isNaN(v) ? null : v))
    .nullable()
    .min(0, 'El salario debe ser mayor o igual a 0')
    .optional(),
});

export type InviteEmployeeInput = yup.InferType<typeof inviteEmployeeSchema>;
export type EditEmployeeInput = yup.InferType<typeof editEmployeeSchema>;
