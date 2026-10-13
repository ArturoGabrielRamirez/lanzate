
import { findBarcodeCache } from '@/features/products/data/find-barcode-cache.data';
import { saveBarcodeCache } from '@/features/products/data/save-barcode-cache.data';
import { updateBarcodeCacheImage } from '@/features/products/data/update-barcode-cache-image.data';
import type { BarcodeLookupResult } from '@/features/products/types/barcode-lookup.types';

import type { BarcodeCache } from '@prisma/client';

// ─── Cache helpers ────────────────────────────────────────────────────────────

function cacheToResult(cache: BarcodeCache): BarcodeLookupResult {
  return {
    name: cache.name,
    brand: cache.brand,
    description: cache.description,
    imageUrl: cache.imageUrl,
    quantity: cache.quantity,
    source: cache.source as BarcodeLookupResult['source'],
  };
}

async function enrichBarcodeImageAsync(barcode: string): Promise<void> {
  try {
    const res = await fetch(
      `https://world.openfoodfacts.org/api/v3/product/${barcode}?product_type=all&fields=image_front_url,image_url`,
      {
        headers: { 'User-Agent': 'Lanzate/1.0 (contacto@lanzate.com)' },
        next: { revalidate: 0 },
      }
    );
    if (!res.ok) return;
    const json = await res.json() as { result?: { id?: string }; product?: Record<string, unknown> };
    if (json.result?.id !== 'product_found' || !json.product) return;
    const imageUrl = (json.product.image_front_url ?? json.product.image_url) as string | undefined;
    if (imageUrl) await updateBarcodeCacheImage(barcode, imageUrl);
  } catch { /* best-effort */ }
}

// ─── Open Facts (unified: food + beauty + products + petfood) ─────────────────

async function lookupOpenFacts(barcode: string): Promise<BarcodeLookupResult | null> {
  try {
    const res = await fetch(
      `https://world.openfoodfacts.org/api/v3/product/${barcode}?product_type=all&fields=product_name,product_name_es,brands,generic_name,generic_name_es,image_front_url,image_url,quantity`,
      {
        headers: { 'User-Agent': 'Lanzate/1.0 (contacto@lanzate.com)' },
        next: { revalidate: 86400 },
      }
    );
    if (!res.ok) return null;
    const json = await res.json() as { result?: { id?: string }; product?: Record<string, unknown> };
    if (json.result?.id !== 'product_found' || !json.product) return null;
    const p = json.product;
    const name = (p.product_name_es ?? p.product_name ?? '') as string;
    if (!name.trim()) return null;
    return {
      name: name.trim(),
      brand: ((p.brands as string | undefined) ?? null)?.split(',')[0]?.trim() ?? null,
      description: ((p.generic_name_es ?? p.generic_name ?? '') as string).trim() || null,
      imageUrl: (p.image_front_url as string | undefined) ?? (p.image_url as string | undefined) ?? null,
      quantity: ((p.quantity as string | undefined) ?? null)?.trim() || null,
      source: 'open-facts',
    };
  } catch {
    return null;
  }
}

// ─── UPCitemdb ────────────────────────────────────────────────────────────────

async function lookupUpcItemdb(barcode: string): Promise<BarcodeLookupResult | null> {
  const key = process.env.UPCITEMDB_API_KEY;
  const url = `https://api.upcitemdb.com/prod/trial/lookup?upc=${barcode}`;
  try {
    const res = await fetch(url, {
      headers: key ? { 'user_key': key, 'key_type': '3scale' } : {},
      next: { revalidate: 86400 },
    });
    if (!res.ok) return null;
    const json = await res.json() as { code: string; items?: Array<Record<string, unknown>> };
    if (json.code !== 'OK' || !json.items?.length) return null;
    const item = json.items[0];
    const name = (item.title as string | undefined) ?? '';
    if (!name.trim()) return null;
    return {
      name: name.trim(),
      brand: (item.brand as string | undefined) ?? null,
      description: (item.description as string | undefined) ?? null,
      imageUrl: ((item.images as string[] | undefined)?.[0]) ?? null,
      quantity: (item.size as string | undefined) ?? null,
      source: 'upcitemdb',
    };
  } catch {
    return null;
  }
}

// ─── ez-catalog (Huggian) ─────────────────────────────────────────────────────

async function lookupEzCatalog(barcode: string): Promise<BarcodeLookupResult | null> {
  const key = process.env.EZCATALOG_API_KEY;
  if (!key) return null;
  try {
    const res = await fetch(`https://api.ez-catalog.com/v1/barcode/${barcode}`, {
      headers: { 'X-Api-Key': key },
      next: { revalidate: 86400 },
    });
    if (!res.ok) return null;
    const json = await res.json() as { product?: Record<string, unknown> };
    if (!json.product) return null;
    const p = json.product;
    const name = (p.name as string | undefined) ?? '';
    if (!name.trim()) return null;
    return {
      name: name.trim(),
      brand: (p.brand as string | undefined) ?? null,
      description: (p.description as string | undefined) ?? null,
      imageUrl: (p.image_url as string | undefined) ?? null,
      quantity: (p.size as string | undefined) ?? null,
      source: 'ez-catalog',
    };
  } catch {
    return null;
  }
}

// ─── Fallback chain ───────────────────────────────────────────────────────────

const ARGENTINA_EAN_PREFIX = '779';

export async function lookupBarcodeService(barcode: string): Promise<BarcodeLookupResult | null> {
  const normalized = barcode.trim().replace(/\s/g, '');
  if (!normalized) return null;

  // 1. Cache-first — check shared barcode cache before hitting external APIs
  const cached = await findBarcodeCache(normalized);
  if (cached) {
    if (!cached.imageUrl) {
      // Enrich image in background for future lookups (SEPA entries start without image)
      void enrichBarcodeImageAsync(normalized);
    }
    return cacheToResult(cached);
  }

  // 2. External API fallback chain
  // Argentine EAN-13 barcodes: try ez-catalog first (local coverage)
  let result: BarcodeLookupResult | null = null;
  if (normalized.startsWith(ARGENTINA_EAN_PREFIX)) {
    result = await lookupEzCatalog(normalized);
  }
  if (!result) {
    result =
      (await lookupOpenFacts(normalized)) ??
      (await lookupUpcItemdb(normalized)) ??
      (await lookupEzCatalog(normalized));
  }

  // 3. Save to cache on hit (fire-and-forget — don't block the response)
  if (result) {
    void saveBarcodeCache(normalized, result);
  }

  return result;
}
