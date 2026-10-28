/**
 * Turns a value into something comparable: numbers, Decimals, dates, objects and
 * empty values ("", null, undefined) compare the way a person would expect.
 */
function normalize(value: unknown): string {
  if (value === null || value === undefined || value === '') return '';
  if (value instanceof Date) return value.toISOString();
  if (typeof value === 'object') {
    const maybeDecimal = value as { toNumber?: () => number };
    if (typeof maybeDecimal.toNumber === 'function') return String(maybeDecimal.toNumber());
    return JSON.stringify(value);
  }
  return String(value);
}

/**
 * Lists which of `keys` changed between `before` and `after`.
 * Keys missing from `after` (partial updates) are treated as untouched.
 *
 * @example
 * getChangedFields({ price: 100, sku: 'A' }, { price: 120 }, ['price', 'sku']) // ['price']
 */
export function getChangedFields(
  before: object | null | undefined,
  after: object | null | undefined,
  keys: readonly string[],
): string[] {
  if (!before || !after) return [];
  const previous = before as Record<string, unknown>;
  const next = after as Record<string, unknown>;
  return keys.filter((key) => next[key] !== undefined && normalize(previous[key]) !== normalize(next[key]));
}

/**
 * Compares a product's variants before and after an edit (matching by id, then by sku) and
 * lists the changed variant fields (e.g. "price"). Adding or removing a variant counts as "variants".
 */
export function getChangedVariantFields<B extends { id: string; sku: string }, A extends { id?: string; sku: string }>(
  before: readonly B[],
  after: readonly A[],
  keys: readonly string[],
): string[] {
  const changed = new Set<string>();
  const matchedIds = new Set<string>();

  for (const incoming of after) {
    const existing = before.find((v) => (incoming.id ? v.id === incoming.id : v.sku === incoming.sku));
    if (!existing) {
      changed.add('variants');
      continue;
    }
    matchedIds.add(existing.id);
    getChangedFields(existing, incoming, keys).forEach((key) => changed.add(key));
  }

  if (before.some((v) => !matchedIds.has(v.id))) changed.add('variants');

  return [...changed];
}

/** The translatable detail for a list of changed fields, or undefined when nothing changed. */
export function toFieldsChangedDetail(fields: string[]) {
  return fields.length > 0 ? { key: 'fieldsChanged', params: { fields: fields.join(',') } } : undefined;
}
