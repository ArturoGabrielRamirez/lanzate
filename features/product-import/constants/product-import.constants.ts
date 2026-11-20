/** Most data rows (header excluded) a file can have, aligned with R-18. */
export const MAX_IMPORT_ROWS = 5000;

/** Option columns read per row ("Option 1 / Value 1" ... "Option 3 / Value 3"). */
export const IMPORT_OPTION_INDEXES = [1, 2, 3] as const;

export const IMPORT_DELIMITERS = [',', ';', '\t'] as const;

/** Stock written when the stock cell is empty. */
export const IMPORT_DEFAULT_STOCK = 0;

/** Fields that have to be mapped to a column for the file to be importable. */
export const REQUIRED_IMPORT_FIELDS = ['name', 'price'] as const;

export const IMPORT_MAX_NAME_LENGTH = 200;
export const IMPORT_MAX_DESCRIPTION_LENGTH = 2000;
export const IMPORT_MAX_BRAND_LENGTH = 100;
export const IMPORT_MAX_SLUG_LENGTH = 100;
export const IMPORT_MAX_SKU_LENGTH = 50;
export const IMPORT_MAX_BARCODE_LENGTH = 64;
export const IMPORT_MAX_OPTION_LENGTH = 100;

/** Most products a single server call creates. The client sends the file in chunks of this size or less. */
export const IMPORT_CHUNK_MAX_PRODUCTS = 50;

/** Chunk size the client uses by default: each product is its own transaction, so a chunk has to fit a request. */
export const IMPORT_CHUNK_DEFAULT_PRODUCTS = 25;

/** Most variants one imported product can have (3 options of 6 values make 216). */
export const IMPORT_MAX_VARIANTS_PER_PRODUCT = 250;

export const IMPORT_WEIGHT_UNIT = 'kg';
export const IMPORT_LENGTH_UNIT = 'cm';

/** Used when a name has no letters or digits at all (so no slug / SKU prefix can be derived). */
export const IMPORT_FALLBACK_SLUG = 'producto';
export const IMPORT_FALLBACK_SKU_PREFIX = 'PRD';

/**
 * Header texts (already normalized: lowercase, no accents, single spaces) that map to a field.
 * Spanish and English, plus the wording of the platforms R-64 will cover.
 */
export const IMPORT_FIELD_ALIASES = {
  urlId: ['identificador de url', 'url identifier', 'handle'],
  name: ['nombre', 'nombre del producto', 'producto', 'titulo', 'name', 'product name', 'title'],
  description: ['descripcion', 'description'],
  brand: ['marca', 'brand'],
  price: ['precio', 'precio de venta', 'price', 'regular price'],
  cost: ['costo', 'precio de costo', 'cost'],
  sku: ['sku', 'codigo', 'codigo sku'],
  barcode: ['codigo de barras', 'barcode', 'ean', 'upc', 'gtin'],
  stock: ['stock', 'cantidad', 'inventario', 'quantity', 'qty'],
  weight: ['peso', 'peso kg', 'weight', 'weight kg'],
  width: ['ancho', 'ancho cm', 'width', 'width cm'],
  height: ['alto', 'alto cm', 'height', 'height cm'],
  depth: ['profundidad', 'profundidad cm', 'largo', 'largo cm', 'depth', 'length'],
} as const;

/** Per-option header texts; `{n}` is the 1-based option number. */
export const IMPORT_OPTION_NAME_ALIASES = [
  'opcion {n}',
  'nombre de opcion {n}',
  'nombre de propiedad {n}',
  'option {n}',
  'option {n} name',
] as const;

export const IMPORT_OPTION_VALUE_ALIASES = [
  'valor {n}',
  'valor de opcion {n}',
  'valor de propiedad {n}',
  'option {n} value',
] as const;

/** A header that only a Tienda Nube bulk-upload file has: it tells which platform the file comes from. */
export const TIENDANUBE_MARKER_ALIASES = ['identificador de url'] as const;

/**
 * Columns of other platforms that Lanzate does not import (normalized header text). They are listed in the
 * preview when they have data, so nothing is lost without the person knowing. The promotional price is its own
 * case: Lanzate handles special prices with campaigns, so the preview says so.
 */
export const IMPORT_PROMOTIONAL_PRICE_ALIASES = ['precio promocional', 'promotional price', 'sale price'] as const;

export const IMPORT_UNSUPPORTED_COLUMN_ALIASES = [
  'categorias',
  'categories',
  'tags',
  'mostrar en tienda',
  'envio sin cargo',
  'titulo para seo',
  'descripcion para seo',
  'producto fisico',
  'mpn',
  'mpn numero de pieza del fabricante',
  'sexo',
  'rango de edad',
  'visibilidad',
] as const;

/** Tienda Nube writes "-" in the stock cell for unlimited stock, and leaves it empty on a new product. */
export const TIENDANUBE_UNLIMITED_STOCK_MARKER = '-';
