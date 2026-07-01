/**
 * Storefront OG / Twitter Card Metadata Tests (Task Group 5)
 *
 * Tests the pure derivation logic that drives the `generateMetadata` functions
 * on the store home page and product detail page.
 *
 * Strategy: inline the image-selection and metadata-building helpers so the
 * tests stay dependency-free (no Next.js server context, no Supabase).
 * The same conditional logic is what the actual page files use.
 */

import { describe, expect, it } from 'vitest';

// ── Store page helpers (mirrors app/[locale]/s/[subdomain]/page.tsx logic) ─────

/**
 * Derives the OG image URL for the store home page.
 * Uses coverImage as primary, logoUrl as fallback, null if neither exists.
 * Mirrors: `const ogImageUrl = store.coverImage ?? store.logoUrl ?? null`
 */
function deriveStoreOgImageUrl(
  coverImage: string | null | undefined,
  logoUrl: string | null | undefined,
): string | null {
  return coverImage ?? logoUrl ?? null;
}

interface StoreOpenGraphImages {
  url: string;
  width: number;
  height: number;
  alt: string;
}

/**
 * Builds the openGraph.images array for the store page.
 * Returns undefined (key omitted) when ogImageUrl is null.
 * Mirrors the conditional spread used in generateMetadata.
 */
function buildStoreOgImages(
  ogImageUrl: string | null,
  storeName: string,
): StoreOpenGraphImages[] | undefined {
  if (ogImageUrl === null) return undefined;
  return [{ url: ogImageUrl, width: 1200, height: 630, alt: storeName }];
}

// ── Product page helpers (mirrors app/[locale]/s/[subdomain]/products/[slug]/page.tsx) ─

interface ProductImage {
  url: string;
}

interface ProductOgImages {
  url: string;
  width: number;
  height: number;
  alt: string;
}

/**
 * Derives the OG image URL for the product detail page.
 * Uses the first product image URL, null if no images exist.
 * Mirrors: `const ogImageUrl = product.images?.[0]?.url ?? null`
 */
function deriveProductOgImageUrl(images: ProductImage[] | null | undefined): string | null {
  return images?.[0]?.url ?? null;
}

/**
 * Builds the openGraph.images array for the product page.
 * Returns undefined (key omitted) when ogImageUrl is null.
 * Mirrors the conditional spread used in generateMetadata.
 */
function buildProductOgImages(
  ogImageUrl: string | null,
  productName: string,
): ProductOgImages[] | undefined {
  if (ogImageUrl === null) return undefined;
  return [{ url: ogImageUrl, width: 1200, height: 630, alt: productName }];
}

// ── Tests: Store home page ─────────────────────────────────────────────────────

describe('Store page generateMetadata — openGraph.images', () => {
  it('includes openGraph.images with coverImage when coverImage exists', () => {
    const coverImage = 'https://cdn.example.com/cover.jpg';
    const logoUrl = 'https://cdn.example.com/logo.png';

    const ogImageUrl = deriveStoreOgImageUrl(coverImage, logoUrl);
    const images = buildStoreOgImages(ogImageUrl, 'My Store');

    expect(ogImageUrl).toBe(coverImage);
    expect(images).toBeDefined();
    expect(images).toHaveLength(1);
    expect(images![0].url).toBe(coverImage);
    expect(images![0].width).toBe(1200);
    expect(images![0].height).toBe(630);
    expect(images![0].alt).toBe('My Store');
  });

  it('falls back to logoUrl when coverImage is null', () => {
    const logoUrl = 'https://cdn.example.com/logo.png';

    const ogImageUrl = deriveStoreOgImageUrl(null, logoUrl);
    const images = buildStoreOgImages(ogImageUrl, 'My Store');

    expect(ogImageUrl).toBe(logoUrl);
    expect(images).toBeDefined();
    expect(images![0].url).toBe(logoUrl);
    expect(images![0].width).toBe(1200);
    expect(images![0].height).toBe(630);
  });

  it('omits openGraph.images entirely when both coverImage and logoUrl are null', () => {
    const ogImageUrl = deriveStoreOgImageUrl(null, null);
    const images = buildStoreOgImages(ogImageUrl, 'My Store');

    expect(ogImageUrl).toBeNull();
    expect(images).toBeUndefined();
  });
});

// ── Tests: Product detail page ─────────────────────────────────────────────────

describe('Product page generateMetadata — openGraph.images', () => {
  it('includes openGraph.images with width 1200 and height 630 when product.images[0] exists', () => {
    const productImages: ProductImage[] = [
      { url: 'https://cdn.example.com/product.jpg' },
      { url: 'https://cdn.example.com/product-2.jpg' },
    ];

    const ogImageUrl = deriveProductOgImageUrl(productImages);
    const images = buildProductOgImages(ogImageUrl, 'Cool Sneakers');

    expect(ogImageUrl).toBe('https://cdn.example.com/product.jpg');
    expect(images).toBeDefined();
    expect(images).toHaveLength(1);
    expect(images![0].url).toBe('https://cdn.example.com/product.jpg');
    expect(images![0].width).toBe(1200);
    expect(images![0].height).toBe(630);
    expect(images![0].alt).toBe('Cool Sneakers');
  });

  it('omits openGraph.images when product.images is an empty array', () => {
    const ogImageUrl = deriveProductOgImageUrl([]);
    const images = buildProductOgImages(ogImageUrl, 'Cool Sneakers');

    expect(ogImageUrl).toBeNull();
    expect(images).toBeUndefined();
  });

  it('omits openGraph.images when product.images is undefined', () => {
    const ogImageUrl = deriveProductOgImageUrl(undefined);
    const images = buildProductOgImages(ogImageUrl, 'Cool Sneakers');

    expect(ogImageUrl).toBeNull();
    expect(images).toBeUndefined();
  });

  it('uses only the first image from product.images array', () => {
    const productImages: ProductImage[] = [
      { url: 'https://cdn.example.com/first.jpg' },
      { url: 'https://cdn.example.com/second.jpg' },
    ];

    const ogImageUrl = deriveProductOgImageUrl(productImages);

    expect(ogImageUrl).toBe('https://cdn.example.com/first.jpg');
  });
});
