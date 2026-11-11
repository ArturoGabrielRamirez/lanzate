import {
  IMPORT_FIELD_ALIASES,
  IMPORT_OPTION_INDEXES,
  IMPORT_OPTION_NAME_ALIASES,
  IMPORT_OPTION_VALUE_ALIASES,
  REQUIRED_IMPORT_FIELDS,
} from '@/features/product-import/constants/product-import.constants';
import type {
  ImportColumnMapping,
  ImportField,
} from '@/features/product-import/types/product-import.types';

/** Lowercase, no accents, punctuation turned into single spaces: "Código de Barras" -> "codigo de barras". */
export function normalizeImportHeader(header: string): string {
  return header
    .toLowerCase()
    .normalize('NFD')
    .replace(/[̀-ͯ]/g, '')
    .replace(/[^a-z0-9]+/g, ' ')
    .trim();
}

function buildAliasMap(): Map<string, ImportField> {
  const map = new Map<string, ImportField>();
  for (const [field, aliases] of Object.entries(IMPORT_FIELD_ALIASES)) {
    for (const alias of aliases) map.set(alias, field as ImportField);
  }
  for (const index of IMPORT_OPTION_INDEXES) {
    for (const template of IMPORT_OPTION_NAME_ALIASES) {
      map.set(template.replace('{n}', String(index)), `optionName${index}`);
    }
    for (const template of IMPORT_OPTION_VALUE_ALIASES) {
      map.set(template.replace('{n}', String(index)), `optionValue${index}`);
    }
  }
  return map;
}

const ALIAS_MAP = buildAliasMap();

/**
 * Maps each header to the field it means. A field is taken by the first column that matches it;
 * later columns with the same meaning are ignored.
 */
export function mapImportColumns(headers: string[]): ImportColumnMapping {
  const taken = new Set<ImportField>();
  const fields = headers.map((header) => {
    const field = ALIAS_MAP.get(normalizeImportHeader(header)) ?? null;
    if (!field || taken.has(field)) return null;
    taken.add(field);
    return field;
  });
  const missing: ImportField[] = REQUIRED_IMPORT_FIELDS.filter((field) => !taken.has(field));
  return { fields, missing };
}
