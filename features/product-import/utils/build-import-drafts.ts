import { slugify } from '@/features/global/utils/slugify';
import {
  IMPORT_DEFAULT_STOCK,
  IMPORT_FALLBACK_SLUG,
  IMPORT_MAX_BARCODE_LENGTH,
  IMPORT_MAX_BRAND_LENGTH,
  IMPORT_MAX_DESCRIPTION_LENGTH,
  IMPORT_MAX_NAME_LENGTH,
  IMPORT_MAX_OPTION_LENGTH,
  IMPORT_MAX_SLUG_LENGTH,
  IMPORT_OPTION_INDEXES,
} from '@/features/product-import/constants/product-import.constants';
import type {
  BuildImportOptions,
  BuildImportResult,
  ImportColumnFields,
  ImportDraftProduct,
  ImportDraftVariant,
  ImportField,
  ImportIssue,
} from '@/features/product-import/types/product-import.types';
import { createImportSkuGenerator, sanitizeImportSku } from '@/features/product-import/utils/import-sku';
import { parseLocalizedNumber } from '@/features/product-import/utils/parse-localized-number';
import { MAX_PRODUCT_PRICE, MIN_PRODUCT_PRICE } from '@/features/products/constants/product-price.constants';

interface OptionCell {
  name: string;
  value: string;
}

interface GroupVariant extends Omit<ImportDraftVariant, 'optionValues'> {
  /** One slot per option column position; `undefined` where the product has no option there. */
  optionSlots: (string | undefined)[];
}

interface ProductGroup {
  name: string;
  description: string | null;
  brand: string | null;
  /** One slot per option column position; `undefined` until a row names it. */
  optionNames: (string | undefined)[];
  hasOptions: boolean;
  variants: GroupVariant[];
}

function normalizeName(name: string): string {
  return name.trim().toLowerCase();
}

function toSet(values: Iterable<string> | undefined, normalize: (value: string) => string): Set<string> {
  const set = new Set<string>();
  if (values) for (const value of values) set.add(normalize(value));
  return set;
}

function uniqueSlug(name: string, taken: Set<string>): string {
  const base = slugify(name).slice(0, IMPORT_MAX_SLUG_LENGTH).replace(/-+$/g, '') || IMPORT_FALLBACK_SLUG;
  let slug = base;
  for (let counter = 2; taken.has(slug); counter += 1) {
    const suffix = `-${counter}`;
    slug = `${base.slice(0, IMPORT_MAX_SLUG_LENGTH - suffix.length)}${suffix}`;
  }
  taken.add(slug);
  return slug;
}

/**
 * Turns the data rows of a file (header already removed) into products ready to be created.
 *
 * Grouping: a row with option values and a name joins every other row with the same name (any case) as a
 * variant of one product. A row with no name and option values is a variant of the previous product
 * (Tienda Nube style). A row with a name and no option values is a simple product.
 *
 * A row with a problem is dropped and reported in `errors`; the rest still import. Rows that import but
 * deserve a look go to `warnings`. SKUs that are empty in the file are generated.
 */
export function buildImportDrafts(
  dataRows: string[][],
  fields: ImportColumnFields,
  options: BuildImportOptions = {}
): BuildImportResult {
  const columnOf = new Map<ImportField, number>();
  fields.forEach((field, column) => {
    if (field && !columnOf.has(field)) columnOf.set(field, column);
  });
  const read = (row: string[], field: ImportField): string => {
    const column = columnOf.get(field);
    return column === undefined ? '' : (row[column] ?? '').trim();
  };

  const existingSkus = toSet(options.existingSkus, (sku) => sku.trim().toUpperCase());
  const takenSlugs = toSet(options.existingSlugs, (slug) => slug.trim().toLowerCase());
  const existingNames = toSet(options.existingNames, normalizeName);

  // Every SKU typed in the file is reserved up front so generated ones never take it.
  const reservedSkus = new Set(existingSkus);
  for (const row of dataRows) {
    const sku = sanitizeImportSku(read(row, 'sku'));
    if (sku) reservedSkus.add(sku);
  }
  const generateSku = createImportSkuGenerator(reservedSkus);
  const usedSkus = new Set<string>();

  const errors: ImportIssue[] = [];
  const warnings: ImportIssue[] = [];
  const groups: ProductGroup[] = [];
  const groupsByName = new Map<string, ProductGroup>();
  const simpleNamesSeen = new Set<string>();
  let lastGroup: ProductGroup | null = null;
  let importableRows = 0;

  const readOptions = (row: string[]): OptionCell[] =>
    IMPORT_OPTION_INDEXES.map((index) => ({
      name: read(row, `optionName${index}`),
      value: read(row, `optionValue${index}`),
    }));

  const readNumber = (row: string[], rowNumber: number, field: ImportField, required: boolean) => {
    const parsed = parseLocalizedNumber(read(row, field));
    if (!parsed.ok) {
      errors.push({ rowNumber, code: 'FIELD_INVALID', field });
      return undefined;
    }
    if (parsed.value === null && required) {
      errors.push({ rowNumber, code: 'FIELD_REQUIRED', field });
      return undefined;
    }
    return parsed.value;
  };

  dataRows.forEach((row, index) => {
    const rowNumber = index + 2;
    const name = read(row, 'name');
    const optionCells = readOptions(row);
    const hasOptionValues = optionCells.some((cell) => cell.value !== '');

    // 1. Which product does the row belong to?
    let group: ProductGroup | undefined;
    if (name === '') {
      if (hasOptionValues && lastGroup?.hasOptions) {
        group = lastGroup;
      } else {
        errors.push({ rowNumber, code: 'NAME_REQUIRED', field: 'name' });
        return;
      }
    } else if (hasOptionValues) {
      group = groupsByName.get(normalizeName(name));
    }

    // 2. A new product: validate the product-level fields once.
    if (!group) {
      const description = read(row, 'description');
      const brand = read(row, 'brand');
      const tooLong: [ImportField, string, number][] = [
        ['name', name, IMPORT_MAX_NAME_LENGTH],
        ['description', description, IMPORT_MAX_DESCRIPTION_LENGTH],
        ['brand', brand, IMPORT_MAX_BRAND_LENGTH],
      ];
      const overflowing = tooLong.filter(([, value, max]) => value.length > max);
      if (overflowing.length > 0) {
        for (const [field] of overflowing) errors.push({ rowNumber, code: 'FIELD_TOO_LONG', field });
        lastGroup = null;
        return;
      }

      group = {
        name,
        description: description || null,
        brand: brand || null,
        optionNames: [],
        hasOptions: hasOptionValues,
        variants: [],
      };
      if (hasOptionValues) {
        groupsByName.set(normalizeName(name), group);
      } else {
        const key = normalizeName(name);
        if (simpleNamesSeen.has(key)) warnings.push({ rowNumber, code: 'DUPLICATE_NAME_IN_FILE', field: 'name' });
        simpleNamesSeen.add(key);
      }
      groups.push(group);
    }
    lastGroup = group;

    // 3. Option names and values of this variant.
    const optionSlots: (string | undefined)[] = [];
    let optionsOk = true;
    optionCells.forEach((cell, position) => {
      if (cell.name && group.optionNames[position] === undefined && cell.value) {
        group.optionNames[position] = cell.name;
      }
      const groupName = group.optionNames[position];
      if (cell.value === '') {
        if (groupName !== undefined) {
          errors.push({ rowNumber, code: 'OPTION_VALUE_MISSING', field: `optionValue${position + 1}` as ImportField });
          optionsOk = false;
        }
        return;
      }
      if (groupName === undefined) {
        errors.push({ rowNumber, code: 'OPTION_NAME_MISSING', field: `optionName${position + 1}` as ImportField });
        optionsOk = false;
        return;
      }
      if (cell.value.length > IMPORT_MAX_OPTION_LENGTH) {
        errors.push({ rowNumber, code: 'FIELD_TOO_LONG', field: `optionValue${position + 1}` as ImportField });
        optionsOk = false;
        return;
      }
      optionSlots[position] = cell.value;
    });
    if (!optionsOk) return;

    const combination = optionSlots.map((value) => value?.toLowerCase() ?? '').join('\u0000');
    if (group.hasOptions && group.variants.some((variant) => variant.optionSlots.map((v) => v?.toLowerCase() ?? '').join('\u0000') === combination)) {
      errors.push({ rowNumber, code: 'DUPLICATE_VARIANT' });
      return;
    }

    // 4. Variant-level fields.
    const errorsBefore = errors.length;
    const price = readNumber(row, rowNumber, 'price', true);
    if (price !== undefined && price !== null && (price < MIN_PRODUCT_PRICE || price > MAX_PRODUCT_PRICE)) {
      errors.push({ rowNumber, code: 'FIELD_INVALID', field: 'price' });
    }
    const cost = readNumber(row, rowNumber, 'cost', false);
    if (cost !== undefined && cost !== null && (cost < 0 || cost > MAX_PRODUCT_PRICE)) {
      errors.push({ rowNumber, code: 'FIELD_INVALID', field: 'cost' });
    }
    const stock = readNumber(row, rowNumber, 'stock', false);
    if (stock !== undefined && stock !== null && (!Number.isInteger(stock) || stock < 0)) {
      errors.push({ rowNumber, code: 'FIELD_INVALID', field: 'stock' });
    }
    const dimensions = (['weight', 'width', 'height', 'depth'] as const).map((field) => {
      const value = readNumber(row, rowNumber, field, false);
      if (value !== undefined && value !== null && value <= 0) {
        errors.push({ rowNumber, code: 'FIELD_INVALID', field });
      }
      return value;
    });
    const barcode = read(row, 'barcode');
    if (barcode.length > IMPORT_MAX_BARCODE_LENGTH) {
      errors.push({ rowNumber, code: 'FIELD_TOO_LONG', field: 'barcode' });
    }

    // 5. SKU: typed ones are adjusted to the store format, empty ones are generated.
    const typedSku = read(row, 'sku');
    const sanitizedSku = sanitizeImportSku(typedSku);
    if (sanitizedSku) {
      if (existingSkus.has(sanitizedSku)) errors.push({ rowNumber, code: 'SKU_EXISTS', field: 'sku' });
      else if (usedSkus.has(sanitizedSku)) errors.push({ rowNumber, code: 'SKU_DUPLICATED_IN_FILE', field: 'sku' });
    }

    // A group left without variants (its only row failed) is dropped when the groups are closed.
    if (errors.length > errorsBefore || price === undefined || price === null) return;

    if (sanitizedSku && sanitizedSku !== typedSku.toUpperCase()) {
      warnings.push({ rowNumber, code: 'SKU_ADJUSTED', field: 'sku' });
    }
    const sku = sanitizedSku || generateSku(group.name);
    usedSkus.add(sku);

    const variant: GroupVariant = {
      rowNumber,
      sku,
      skuGenerated: !sanitizedSku,
      price,
      cost: cost ?? null,
      barcode: barcode || null,
      stock: stock ?? IMPORT_DEFAULT_STOCK,
      optionSlots,
      weight: dimensions[0] ?? null,
      width: dimensions[1] ?? null,
      height: dimensions[2] ?? null,
      depth: dimensions[3] ?? null,
    };
    group.variants.push(variant);
    importableRows += 1;
  });

  // 6. Close the groups: drop the empty ones, compact the option positions, give slugs.
  const products: ImportDraftProduct[] = [];
  for (const group of groups) {
    if (group.variants.length === 0) continue;
    const positions = group.optionNames
      .map((optionName, position) => (optionName === undefined ? -1 : position))
      .filter((position) => position !== -1);
    const firstRow = group.variants[0].rowNumber;
    if (existingNames.has(normalizeName(group.name))) {
      warnings.push({ rowNumber: firstRow, code: 'NAME_EXISTS', field: 'name' });
    }
    products.push({
      name: group.name,
      slug: uniqueSlug(group.name, takenSlugs),
      description: group.description,
      brand: group.brand,
      optionNames: positions.map((position) => group.optionNames[position] as string),
      variants: group.variants.map(({ optionSlots, ...variant }) => ({
        ...variant,
        optionValues: positions.map((position) => optionSlots[position] as string),
      })),
    });
  }

  warnings.sort((a, b) => a.rowNumber - b.rowNumber);
  errors.sort((a, b) => a.rowNumber - b.rowNumber);

  return { products, errors, warnings, totalRows: dataRows.length, importableRows };
}
