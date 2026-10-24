import type { NumberFieldUnitOption } from '@/features/global/types/form';

/** Units offered for a product's weight. The number is never converted when the unit changes. */
export const WEIGHT_UNIT_OPTIONS: NumberFieldUnitOption[] = [
  { value: 'kg', label: 'kg' },
  { value: 'g', label: 'g' },
  { value: 'lb', label: 'lb' },
  { value: 'oz', label: 'oz' },
];

/** Units offered for a product's width, height and depth. */
export const DIMENSION_UNIT_OPTIONS: NumberFieldUnitOption[] = [
  { value: 'cm', label: 'cm' },
  { value: 'in', label: 'in' },
  { value: 'm', label: 'm' },
];
