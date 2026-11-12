/** Products shown in the preview table (the rest are only counted). */
export const IMPORT_PREVIEW_PRODUCTS = 8;

/** Row problems listed on screen; the full list goes in the downloadable report. */
export const IMPORT_PREVIEW_ISSUES = 8;

/** A file bigger than this is refused before it is read (5,000 rows is about 2 MB). */
export const IMPORT_MAX_FILE_BYTES = 8 * 1024 * 1024;

export const IMPORT_ACCEPTED_FILES = '.csv,.txt,text/csv,text/plain';

export const IMPORT_EXCEL_EXTENSIONS = ['.xlsx', '.xls', '.ods'] as const;
export const IMPORT_CSV_EXTENSIONS = ['.csv', '.txt'] as const;

/** The report and the template use `;` because that is what Excel in Spanish opens in columns. */
export const IMPORT_FILE_DELIMITER = ';';

export const IMPORT_TEMPLATE_FILE_NAME = 'lanzate-plantilla-productos.csv';
export const IMPORT_REPORT_FILE_NAME = 'lanzate-informe-importacion.csv';

/** Header of the Lanzate template. Every one of these is a name `mapImportColumns` already understands. */
export const IMPORT_TEMPLATE_HEADERS = [
  'Nombre',
  'Descripción',
  'Marca',
  'Precio',
  'Costo',
  'SKU',
  'Código de barras',
  'Stock',
  'Peso (kg)',
  'Ancho (cm)',
  'Alto (cm)',
  'Profundidad (cm)',
  'Opción 1',
  'Valor 1',
  'Opción 2',
  'Valor 2',
  'Opción 3',
  'Valor 3',
] as const;

/** One simple product and one with two options, so the template shows both shapes. */
export const IMPORT_TEMPLATE_EXAMPLE_ROWS: string[][] = [
  ['Gorra lisa', 'Gorra de algodón', 'Acme', '4500', '2000', 'GORRA-001', '', '10', '0,2', '', '', '', '', '', '', '', '', ''],
  ['Remera básica', 'Remera de algodón peinado', 'Acme', '8900', '4000', 'REM-AZ-S', '', '5', '', '', '', '', 'Color', 'Azul', 'Talle', 'S', '', ''],
  ['Remera básica', '', '', '8900', '4000', 'REM-AZ-M', '', '8', '', '', '', '', 'Color', 'Azul', 'Talle', 'M', '', ''],
  ['Remera básica', '', '', '9500', '4200', 'REM-RO-S', '', '3', '', '', '', '', 'Color', 'Rojo', 'Talle', 'S', '', ''],
];

/** Where the ids of the products of the last import are remembered, per store, to offer "Activar todos". */
export const IMPORTED_DRAFTS_STORAGE_PREFIX = 'lanzate:imported-drafts:';

/** UTF-8 byte order mark: Excel needs it to open a UTF-8 CSV with the accents right. */
export const IMPORT_CSV_BOM = '\uFEFF';

/** Columns of the preview table: name, variants, price, stock. */
export const IMPORT_PREVIEW_ROW_GRID_CLASSNAME = 'md:grid-cols-[2fr_90px_1.2fr_90px]';
