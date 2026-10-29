/**
 * Sale Event Validation Schemas
 *
 * Yup schemas for create and edit sale event forms.
 * Follows the baseSaleEventSchema composition pattern from employee.schema.ts.
 */

import * as yup from 'yup';

import { SaleEventDiscountType, SaleEventScope } from '@/features/sale-events/types';

// COMBO_PRICE is intentionally excluded: combos are disabled until bundle
// proration exists (see agent-os/audits/pos-money-integrity-plan.md).
const VALID_DISCOUNT_TYPES = [
  SaleEventDiscountType.PERCENTAGE,
  SaleEventDiscountType.FIXED_PRICE,
] as const;

const VALID_SCOPES = [
  SaleEventScope.ALL_STORE,
  SaleEventScope.SPECIFIC_PRODUCTS,
] as const;

const baseSaleEventSchema = {
  name: yup
    .string()
    .trim()
    .required('El nombre es obligatorio')
    .max(100, 'El nombre debe tener menos de 100 caracteres'),

  discountType: yup
    .mixed<SaleEventDiscountType>()
    .oneOf(VALID_DISCOUNT_TYPES, 'Tipo de descuento inválido')
    .required('El tipo de descuento es obligatorio'),

  value: yup
    .number()
    .required('El valor es obligatorio')
    .min(0.01, 'El valor debe ser mayor a 0')
    .when('discountType', {
      is: SaleEventDiscountType.PERCENTAGE,
      then: (schema) => schema.max(100, 'El porcentaje no puede superar 100%'),
    }),

  // Chains with other combinable campaigns (D1). Only percentages chain — the
  // data layer saves it off for a fixed price whatever the client sends.
  combinable: yup.boolean().default(false),

  scope: yup
    .mixed<SaleEventScope>()
    .oneOf(VALID_SCOPES, 'Alcance inválido')
    .required('El alcance es obligatorio'),

  startAt: yup
    .date()
    .required('La fecha de inicio es obligatoria')
    .typeError('Ingresá una fecha válida'),

  endAt: yup
    .date()
    .nullable()
    .optional()
    .typeError('Ingresá una fecha válida')
    .test(
      'end-after-start',
      'La fecha de fin debe ser posterior a la de inicio',
      function (endAt) {
        const { startAt } = this.parent as { startAt?: Date };
        if (!endAt || !startAt) return true;
        return endAt > startAt;
      },
    ),
};

/**
 * Campaign targets (point 10): productIds are whole products (variants created
 * later included), variantIds picked variants (only those). SPECIFIC_PRODUCTS
 * needs at least one of either; ownership is checked server-side by
 * validateSaleEventTargetsService.
 */
const targetsSchema = {
  productIds: yup
    .array()
    .of(yup.string().required())
    .default([])
    .test(
      'at-least-one-target',
      'Seleccioná al menos un producto o una variante',
      function (productIds) {
        const { scope, variantIds } = this.parent as { scope?: SaleEventScope; variantIds?: string[] };
        if (scope !== SaleEventScope.SPECIFIC_PRODUCTS) return true;
        return (productIds?.length ?? 0) + (variantIds?.length ?? 0) > 0;
      },
    ),

  variantIds: yup.array().of(yup.string().required()).default([]),
};

export const createSaleEventSchema = yup.object({
  ...baseSaleEventSchema,

  ...targetsSchema,
});

export const editSaleEventSchema = yup.object({
  ...baseSaleEventSchema,

  ...targetsSchema,
});

export type CreateSaleEventInput = yup.InferType<typeof createSaleEventSchema>;
export type EditSaleEventInput = yup.InferType<typeof editSaleEventSchema>;
