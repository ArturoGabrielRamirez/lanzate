import * as yup from 'yup';

import { RESERVED_SUBDOMAINS } from '@/features/subdomain/constants';

export const STORE_VALIDATION_KEYS = {
  NAME_REQUIRED: 'validation.store.name.required',
  NAME_MIN: 'validation.store.name.min',
  NAME_MAX: 'validation.store.name.max',
  DESCRIPTION_MAX: 'validation.store.description.max',
  SUBDOMAIN_REQUIRED: 'validation.store.subdomain.required',
  SUBDOMAIN_FORMAT: 'validation.store.subdomain.format',
  SUBDOMAIN_MIN: 'validation.store.subdomain.min',
  SUBDOMAIN_MAX: 'validation.store.subdomain.max',
  SUBDOMAIN_RESERVED: 'validation.store.subdomain.reserved',
  TAX_RATE_MIN: 'validation.store.taxRate.min',
  TAX_RATE_MAX: 'validation.store.taxRate.max',
} as const;

export const storeBasicInfoSchema = yup.object({
  name: yup
    .string()
    .required(STORE_VALIDATION_KEYS.NAME_REQUIRED)
    .min(1, STORE_VALIDATION_KEYS.NAME_MIN)
    .max(100, STORE_VALIDATION_KEYS.NAME_MAX)
    .trim(),
  description: yup
    .string()
    .max(500, STORE_VALIDATION_KEYS.DESCRIPTION_MAX)
    .trim()
    .default(undefined),
  subdomain: yup
    .string()
    .required(STORE_VALIDATION_KEYS.SUBDOMAIN_REQUIRED)
    .lowercase()
    .matches(/^[a-z0-9-]+$/, STORE_VALIDATION_KEYS.SUBDOMAIN_FORMAT)
    .min(3, STORE_VALIDATION_KEYS.SUBDOMAIN_MIN)
    .max(63, STORE_VALIDATION_KEYS.SUBDOMAIN_MAX)
    .trim()
    .test(
      'not-reserved',
      STORE_VALIDATION_KEYS.SUBDOMAIN_RESERVED,
      (value) => !value || !RESERVED_SUBDOMAINS.includes(value)
    ),
});

export type StoreBasicInfoInput = yup.InferType<typeof storeBasicInfoSchema>;
