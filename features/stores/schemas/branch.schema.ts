import * as yup from 'yup';

/**
 * Branch Basic Info Schema
 */
export const branchBasicInfoSchema = yup.object({
    name: yup
        .string()
        .required('El nombre de la sucursal es obligatorio')
        .min(1, 'El nombre debe tener al menos 1 caracter')
        .max(100, 'El nombre no puede exceder los 100 caracteres')
        .trim(),
    isMain: yup.boolean().default(false).required(),
});

/**
 * Branch Contact Schema
 */
export const branchContactSchema = yup.object({
    phone: yup
        .string()
        .max(20, 'El telefono no puede exceder los 20 caracteres')
        .nullable()
        .transform((value) => (value === '' ? null : value))
        .required(),
    email: yup
        .string()
        .email('Formato de email invalido')
        .nullable()
        .transform((value) => (value === '' ? null : value))
        .required(),
});

/**
 * Branch Address Schema
 */
export const branchAddressSchema = yup.object({
    address: yup
        .string()
        .max(200, 'La direccion no puede exceder los 200 caracteres')
        .nullable()
        .transform((value) => (value === '' ? null : value))
        .required(),
});

/**
 * Inferred Types
 */
export type BranchBasicInfoInput = yup.InferType<typeof branchBasicInfoSchema>;
export type BranchContactInput = yup.InferType<typeof branchContactSchema>;
export type BranchAddressInput = yup.InferType<typeof branchAddressSchema>;
