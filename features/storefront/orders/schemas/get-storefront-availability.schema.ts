import * as yup from 'yup'

/** A grid page has STOREFRONT_PAGE_SIZE products, each with a handful of variants; this is a generous ceiling. */
export const STOREFRONT_AVAILABILITY_MAX_VARIANTS = 200

export const getStorefrontAvailabilitySchema = yup.object({
  subdomain: yup.string().required(),
  variantIds: yup
    .array(yup.string().required())
    .required()
    .max(STOREFRONT_AVAILABILITY_MAX_VARIANTS),
})
