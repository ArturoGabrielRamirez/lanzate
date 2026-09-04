/**
 * Sale Event Validation Schemas
 *
 * Yup schemas for create and edit sale event forms.
 * Follows the baseSaleEventSchema composition pattern from employee.schema.ts.
 */

import * as yup from 'yup';

import { SaleEventDiscountType, SaleEventScope } from '@/features/sale-events/types';

const VALID_DISCOUNT_TYPES = [
  SaleEventDiscountType.PERCENTAGE,
  SaleEventDiscountType.FIXED_PRICE,
  SaleEventDiscountType.COMBO_PRICE,
] as const;

const VALID_SCOPES = [
  SaleEventScope.ALL_STORE,
  SaleEventScope.SPECIFIC_PRODUCTS,
  SaleEventScope.BUNDLE,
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
    .min(0, 'El valor debe ser mayor o igual a 0')
    .when('discountType', {
      is: SaleEventDiscountType.PERCENTAGE,
      then: (schema) => schema.max(100, 'El porcentaje no puede superar 100%'),
    }),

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

export const createSaleEventSchema = yup.object({
  ...baseSaleEventSchema,

  productIds: yup
    .array()
    .of(yup.string().required())
    .when('scope', {
      is: SaleEventScope.SPECIFIC_PRODUCTS,
      then: (schema) =>
        schema
          .min(1, 'Seleccioná al menos un producto')
          .required('Seleccioná al menos un producto'),
      otherwise: (schema) => schema.optional(),
    }),

  bundleId: yup.string().when('scope', {
    is: SaleEventScope.BUNDLE,
    then: (schema) => schema.required('Seleccioná un combo'),
    otherwise: (schema) => schema.optional().nullable(),
  }),
});

export const editSaleEventSchema = yup.object({
  ...baseSaleEventSchema,

  productIds: yup
    .array()
    .of(yup.string().required())
    .when('scope', {
      is: SaleEventScope.SPECIFIC_PRODUCTS,
      then: (schema) =>
        schema
          .min(1, 'Seleccioná al menos un producto')
          .required('Seleccioná al menos un producto'),
      otherwise: (schema) => schema.optional(),
    }),

  bundleId: yup.string().when('scope', {
    is: SaleEventScope.BUNDLE,
    then: (schema) => schema.required('Seleccioná un combo'),
    otherwise: (schema) => schema.optional().nullable(),
  }),
});

export type CreateSaleEventInput = yup.InferType<typeof createSaleEventSchema>;
export type EditSaleEventInput = yup.InferType<typeof editSaleEventSchema>;
