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

const DATE_ONLY = /^\d{4}-\d{2}-\d{2}$/;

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
    .required('El alcance es obligatorio')
    .test(
      'no-fixed-price-all-store',
      'El precio fijo no se puede aplicar a toda la tienda',
      function (scope) {
        const { discountType } = this.parent as { discountType?: SaleEventDiscountType };
        if (scope !== SaleEventScope.ALL_STORE) return true;
        return discountType !== SaleEventDiscountType.FIXED_PRICE;
      },
    ),

  // Calendar dates ('YYYY-MM-DD'), not datetimes (D6): the owner picks a day,
  // the server anchors it to the start/end of that day in Argentina
  // (start-of-day-in-time-zone.ts) — never the browser's own time zone.
  startAt: yup
    .string()
    .required('La fecha de inicio es obligatoria')
    .matches(DATE_ONLY, 'Ingresá una fecha válida'),

  endAt: yup
    .string()
    .nullable()
    .optional()
    .matches(DATE_ONLY, { message: 'Ingresá una fecha válida', excludeEmptyString: true })
    .test(
      'end-after-start',
      'La fecha de fin debe ser posterior o igual a la de inicio',
      function (endAt) {
        const { startAt } = this.parent as { startAt?: string };
        if (!endAt || !startAt) return true;
        return endAt >= startAt; // 'YYYY-MM-DD' compara bien como texto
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
