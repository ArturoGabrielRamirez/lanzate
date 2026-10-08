import type { BarcodeLookupResult } from '@/features/products/types/barcode-lookup.types';

// ─── Open Food Facts ──────────────────────────────────────────────────────────

async function lookupOpenFoodFacts(barcode: string): Promise<BarcodeLookupResult | null> {
  try {
    const res = await fetch(`https://world.openfoodfacts.org/api/v0/product/${barcode}.json`, {
      headers: { 'User-Agent': 'Lanzate/1.0 (contacto@lanzate.com)' },
      next: { revalidate: 86400 },
    });
    if (!res.ok) return null;
    const json = await res.json() as { status: number; product?: Record<string, unknown> };
    if (json.status !== 1 || !json.product) return null;
    const p = json.product;
    const name = (p.product_name_es ?? p.product_name ?? '') as string;
    if (!name.trim()) return null;
    return {
      name: name.trim(),
      brand: ((p.brands as string | undefined) ?? null)?.split(',')[0]?.trim() ?? null,
      description: ((p.generic_name_es ?? p.generic_name ?? '') as string).trim() || null,
      imageUrl: (p.image_front_url as string | undefined) ?? (p.image_url as string | undefined) ?? null,
      quantity: ((p.quantity as string | undefined) ?? null)?.trim() || null,
      source: 'open-food-facts',
    };
  } catch {
    return null;
  }
}

// ─── Open Beauty Facts ────────────────────────────────────────────────────────

async function lookupOpenBeautyFacts(barcode: string): Promise<BarcodeLookupResult | null> {
  try {
    const res = await fetch(`https://world.openbeautyfacts.org/api/v0/product/${barcode}.json`, {
      headers: { 'User-Agent': 'Lanzate/1.0 (contacto@lanzate.com)' },
      next: { revalidate: 86400 },
    });
    if (!res.ok) return null;
    const json = await res.json() as { status: number; product?: Record<string, unknown> };
    if (json.status !== 1 || !json.product) return null;
    const p = json.product;
    const name = (p.product_name_es ?? p.product_name ?? '') as string;
    if (!name.trim()) return null;
    return {
      name: name.trim(),
      brand: ((p.brands as string | undefined) ?? null)?.split(',')[0]?.trim() ?? null,
      description: ((p.generic_name_es ?? p.generic_name ?? '') as string).trim() || null,
      imageUrl: (p.image_front_url as string | undefined) ?? (p.image_url as string | undefined) ?? null,
      quantity: ((p.quantity as string | undefined) ?? null)?.trim() || null,
      source: 'open-beauty-facts',
    };
  } catch {
    return null;
  }
}

// ─── Open Products Facts ──────────────────────────────────────────────────────

async function lookupOpenProductsFacts(barcode: string): Promise<BarcodeLookupResult | null> {
  try {
    const res = await fetch(`https://world.openproductsfacts.org/api/v0/product/${barcode}.json`, {
      headers: { 'User-Agent': 'Lanzate/1.0 (contacto@lanzate.com)' },
      next: { revalidate: 86400 },
    });
    if (!res.ok) return null;
    const json = await res.json() as { status: number; product?: Record<string, unknown> };
    if (json.status !== 1 || !json.product) return null;
    const p = json.product;
    const name = (p.product_name_es ?? p.product_name ?? '') as string;
    if (!name.trim()) return null;
    return {
      name: name.trim(),
      brand: ((p.brands as string | undefined) ?? null)?.split(',')[0]?.trim() ?? null,
      description: ((p.generic_name_es ?? p.generic_name ?? '') as string).trim() || null,
      imageUrl: (p.image_front_url as string | undefined) ?? (p.image_url as string | undefined) ?? null,
      quantity: ((p.quantity as string | undefined) ?? null)?.trim() || null,
      source: 'open-products-facts',
    };
  } catch {
    return null;
  }
}

// ─── UPCitemdb ────────────────────────────────────────────────────────────────

async function lookupUpcItemdb(barcode: string): Promise<BarcodeLookupResult | null> {
  const key = process.env.UPCITEMDB_API_KEY;
  // Works without key (trial mode, 100 req/day); key unlocks higher limits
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

  // Argentine EAN-13 barcodes: try ez-catalog first (local coverage), then open facts family
  if (normalized.startsWith(ARGENTINA_EAN_PREFIX)) {
    const ezResult = await lookupEzCatalog(normalized);
    if (ezResult) return ezResult;
  }

  const result =
    (await lookupOpenFoodFacts(normalized)) ??
    (await lookupOpenBeautyFacts(normalized)) ??
    (await lookupOpenProductsFacts(normalized)) ??
    (await lookupUpcItemdb(normalized)) ??
    (await lookupEzCatalog(normalized));

  return result;
}
