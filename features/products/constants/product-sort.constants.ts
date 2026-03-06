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
