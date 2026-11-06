/**
 * Product Expiry Validation Schemas
 *
 * Yup schemas for create batch, report batch, and approve adjustment forms.
 */

import * as yup from 'yup';

import { VALID_ADJUSTMENT_TYPES } from '@/features/product-expiry/constants';
import { BatchAdjustmentType } from '@/features/product-expiry/types';

// ─── Create Batch Schema ──────────────────────────────────────────────────────

export const createBatchSchema = yup.object({
  productId: yup.string().required('El producto es obligatorio'),

  variantId: yup.string().optional().nullable(),

  branchId: yup.string().required('La sucursal es obligatoria'),

  batchCode: yup.string().trim().optional().nullable(),

  quantity: yup
    .number()
    .required('La cantidad es obligatoria')
    .integer('La cantidad debe ser un número entero')
    .min(1, 'La cantidad debe ser mayor a 0'),

  expiryDate: yup
    .date()
    .required('La fecha de vencimiento es obligatoria')
    .typeError('Ingresá una fecha válida'),

  receivedAt: yup
    .date()
    .required('La fecha de recepción es obligatoria')
    .typeError('Ingresá una fecha válida'),
});

// ─── Stock ↔ lots corrections (bloque 2) ─────────────────────────────────────

export const declareUntrackedStockSchema = yup.object({
  variantId: yup.string().required('La variante es obligatoria'),
  branchId: yup.string().required('La sucursal es obligatoria'),
  quantity: yup
    .number()
    .required('La cantidad es obligatoria')
    .integer('La cantidad debe ser un número entero')
    .min(1, 'La cantidad debe ser mayor a 0'),
  expiryDate: yup
    .date()
    .required('La fecha de vencimiento es obligatoria')
    .typeError('Ingresá una fecha válida'),
  batchCode: yup.string().trim().optional().nullable(),
});

export const reconcileStockToLotsSchema = yup.object({
  variantId: yup.string().required('La variante es obligatoria'),
  branchId: yup.string().required('La sucursal es obligatoria'),
  expectedStock: yup.number().required().integer(),
  expectedLots: yup.number().required().integer().min(0),
});

// ─── Report Batch Schema ──────────────────────────────────────────────────────

export const reportBatchSchema = yup.object({
  batchId: yup.string().required('El lote es obligatorio'),

  type: yup
    .mixed<BatchAdjustmentType>()
    .oneOf(VALID_ADJUSTMENT_TYPES, 'Tipo de ajuste inválido')
    .required('El tipo de ajuste es obligatorio'),

  reason: yup
    .string()
    .trim()
    .required('El motivo es obligatorio')
    .min(5, 'El motivo debe tener al menos 5 caracteres'),

  costAmount: yup
    .number()
    .nullable()
    .optional()
    .min(0, 'El monto debe ser mayor o igual a 0')
    .when('type', {
      is: BatchAdjustmentType.PERDIDA_TOTAL,
      then: (schema) =>
        schema.required('El monto de pérdida es obligatorio para PERDIDA_TOTAL'),
      otherwise: (schema) => schema.optional().nullable(),
    }),
});

// ─── Update Batch Adjustment Report Schema ───────────────────────────────────
// Same shape as reportBatchSchema, plus the id of the PENDING adjustment being
// edited — used by "Editar reporte" to update an existing report instead of
// creating a new one (see update-batch-adjustment-report.service.ts).

export const updateBatchAdjustmentReportSchema = yup.object({
  adjustmentId: yup.string().required('El reporte es obligatorio'),

  type: yup
    .mixed<BatchAdjustmentType>()
    .oneOf(VALID_ADJUSTMENT_TYPES, 'Tipo de ajuste inválido')
    .required('El tipo de ajuste es obligatorio'),

  reason: yup
    .string()
    .trim()
    .required('El motivo es obligatorio')
    .min(5, 'El motivo debe tener al menos 5 caracteres'),

  costAmount: yup
    .number()
    .nullable()
    .optional()
    .min(0, 'El monto debe ser mayor o igual a 0')
    .when('type', {
      is: BatchAdjustmentType.PERDIDA_TOTAL,
      then: (schema) =>
        schema.required('El monto de pérdida es obligatorio para PERDIDA_TOTAL'),
      otherwise: (schema) => schema.optional().nullable(),
    }),
});

// ─── Approve Batch Adjustment Schema ─────────────────────────────────────────

// ─── Reject / withdraw a report (bloque 4) ───────────────────────────────────

export const rejectBatchAdjustmentSchema = yup.object({
  adjustmentId: yup.string().required('El reporte es obligatorio'),
  reason: yup.string().trim().max(500, 'El motivo puede tener hasta 500 caracteres').optional().nullable(),
});

export const approveBatchAdjustmentSchema = yup.object({
  adjustmentId: yup.string().required('El ajuste es obligatorio'),
  // RENOVADO: override the auto-derived values. CORRECCION_CANTIDAD: required
  // (enforced service-side, see approve-batch-adjustment.service.ts) corrected
  // quantity — min 0 because a correction may legitimately zero out a batch.
  newExpiryDate: yup.date().optional().nullable().typeError('Ingresá una fecha válida'),
  newQuantity: yup.number().integer().min(0).optional().nullable(),
});

// ─── Resolve Batch Hold Schema ────────────────────────────────────────────────

export const resolveBatchHoldSchema = yup.object({
  batchId: yup.string().required('El lote es obligatorio'),
  creditedQuantity: yup.number().integer().min(1).optional().nullable(),
});

// ─── Inferred Types ───────────────────────────────────────────────────────────

export type CreateBatchInput = yup.InferType<typeof createBatchSchema>;
export type ReportBatchInput = yup.InferType<typeof reportBatchSchema>;
export type UpdateBatchAdjustmentReportInput = yup.InferType<typeof updateBatchAdjustmentReportSchema>;
export type ApproveBatchAdjustmentInput = yup.InferType<typeof approveBatchAdjustmentSchema>;
export type ResolveBatchHoldInput = yup.InferType<typeof resolveBatchHoldSchema>;

export type DeclareUntrackedStockInput = yup.InferType<typeof declareUntrackedStockSchema>;
export type ReconcileStockToLotsInput = yup.InferType<typeof reconcileStockToLotsSchema>;
export type RejectBatchAdjustmentInput = yup.InferType<typeof rejectBatchAdjustmentSchema>;
