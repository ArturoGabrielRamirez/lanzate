/** Default sort value for product listings. */
export const PRODUCT_DEFAULT_SORT = 'createdAt-desc';

/** Sort options for product filter UI. */
export const PRODUCT_SORT_OPTIONS = [
  {
    value: 'createdAt-desc',
    label: 'Más recientes',
    description: 'Productos agregados recientemente primero',
  },
  {
    value: 'price-asc',
    label: 'Menor precio',
    description: 'Productos con el precio más bajo primero',
  },
  {
    value: 'price-desc',
    label: 'Mayor precio',
    description: 'Productos con el precio más alto primero',
  },
  {
    value: 'name-asc',
    label: 'Nombre A-Z',
    description: 'Productos ordenados alfabéticamente',
  },
  {
    value: 'name-desc',
    label: 'Nombre Z-A',
    description: 'Productos ordenados alfabéticamente en reversa',
  },
] as const;

/** Returns sort options with translated labels. Call from a client component. */
export function getProductSortOptions(t: (key: string) => string) {
  return [
    { value: 'createdAt-desc', label: t('newestLabel'), description: t('newestDesc') },
    { value: 'price-asc', label: t('priceAscLabel'), description: t('priceAscDesc') },
    { value: 'price-desc', label: t('priceDescLabel'), description: t('priceDescDesc') },
    { value: 'name-asc', label: t('nameAscLabel'), description: t('nameAscDesc') },
    { value: 'name-desc', label: t('nameDescLabel'), description: t('nameDescDesc') },
  ]
}
