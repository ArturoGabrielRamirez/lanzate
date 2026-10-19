/**
 * Single source of truth for the Lanzate brand logo asset on disk.
 *
 * Used by contexts that can't render the <Brand> component directly
 * (it relies on Tailwind + React): email templates, invoice PDFs, and
 * generated flyer images all read the same rasterized file instead of
 * each hardcoding their own path.
 */
export const BRAND_LOGO_RELATIVE_PATH = 'brand/logo.png' as const
export const BRAND_LOGO_URL = `https://lanzate.app/${BRAND_LOGO_RELATIVE_PATH}`
