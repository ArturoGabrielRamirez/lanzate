/**
 * Converts a string to a URL-friendly slug.
 * Lowercases, strips accents, and replaces non-alphanumeric characters with hyphens.
 *
 * @example
 * slugify("Mi Tienda Número 1") // "mi-tienda-numero-1"
 */
export function slugify(text: string): string {
  return text
    .toLowerCase()
    .normalize("NFD")
    .replace(/[\u0300-\u036f]/g, "")
    .replace(/[^a-z0-9]+/g, "-")
    .replace(/^-+|-+$/g, "");
}
