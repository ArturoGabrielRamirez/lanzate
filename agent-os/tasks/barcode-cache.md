# Tasks: Barcode Cache (`feature/barcode-cache`)

Spec de referencia: `agent-os/specs/barcode-cache.md`

---

## Grupo 1 — Prisma

### T1. Agregar modelo `BarcodeCache` al schema
**Archivo:** `prisma/schema.prisma`

Agregar al final del schema:
```prisma
model BarcodeCache {
  barcode     String   @id
  name        String
  brand       String?
  description String?
  imageUrl    String?
  quantity    String?
  source      String
  hitCount    Int      @default(1)
  createdAt   DateTime @default(now())
  updatedAt   DateTime @updatedAt

  @@map("barcode_cache")
}
```

### T2. Generar migración Prisma
```bash
bunx prisma migrate dev --name add_barcode_cache
```
Verificar que el archivo `migration.sql` generado contiene `CREATE TABLE "barcode_cache"` con todos los campos.

---

## Grupo 2 — Capa de datos

### T3. `find-barcode-cache.data.ts`
**Archivo:** `features/products/data/find-barcode-cache.data.ts`

```ts
import prisma from '@/lib/prisma';
import type { BarcodeCache } from '@prisma/client';

export async function findBarcodeCache(barcode: string): Promise<BarcodeCache | null> {
  const hit = await prisma.barcodeCache.findUnique({ where: { barcode } });
  if (hit) {
    await prisma.barcodeCache.update({
      where: { barcode },
      data: { hitCount: { increment: 1 } },
    });
  }
  return hit;
}
```

### T4. `save-barcode-cache.data.ts`
**Archivo:** `features/products/data/save-barcode-cache.data.ts`

Upsert de un resultado de lookup. Al hacer update, no sobreescribir campos que ya tenían valor con null (preserva calidad de datos entre fuentes).

```ts
import prisma from '@/lib/prisma';
import type { BarcodeLookupResult } from '@/features/products/types/barcode-lookup.types';

export async function saveBarcodeCache(
  barcode: string,
  result: BarcodeLookupResult
): Promise<void> {
  await prisma.barcodeCache.upsert({
    where: { barcode },
    create: {
      barcode,
      name: result.name,
      brand: result.brand,
      description: result.description,
      imageUrl: result.imageUrl,
      quantity: result.quantity,
      source: result.source,
    },
    update: {
      name: result.name,
      ...(result.brand != null && { brand: result.brand }),
      ...(result.description != null && { description: result.description }),
      ...(result.imageUrl != null && { imageUrl: result.imageUrl }),
      ...(result.quantity != null && { quantity: result.quantity }),
      source: result.source,
      updatedAt: new Date(),
    },
  });
}
```

### T5. `update-barcode-cache-image.data.ts`
**Archivo:** `features/products/data/update-barcode-cache-image.data.ts`

Update parcial usado por el enrichment lazy.

```ts
import prisma from '@/lib/prisma';

export async function updateBarcodeCacheImage(
  barcode: string,
  imageUrl: string
): Promise<void> {
  await prisma.barcodeCache.update({
    where: { barcode },
    data: { imageUrl },
  });
}
```

### T6. Actualizar `features/products/data/index.ts`
Agregar exports de las tres funciones nuevas.

---

## Grupo 3 — Service

### T7. Actualizar `lookup-barcode.service.ts`

**Lógica nueva (en orden):**
1. `findBarcodeCache(normalized)` → si hit con imageUrl: retornar mapeado a `BarcodeLookupResult`.
2. Si hit sin imageUrl: retornar resultado + disparar `enrichBarcodeImageAsync` en background (no await).
3. Si miss: ejecutar cadena de APIs existente.
4. Si cadena retorna resultado: llamar `saveBarcodeCache` (sin await — fire and forget), retornar resultado.

**Función helper privada `enrichBarcodeImageAsync`:**
```ts
async function enrichBarcodeImageAsync(barcode: string): Promise<void> {
  try {
    const res = await fetch(
      `https://world.openfoodfacts.org/api/v3/product/${barcode}?product_type=all&fields=image_front_url,image_url`,
      { headers: { 'User-Agent': 'Lanzate/1.0 (contacto@lanzate.com)' }, next: { revalidate: 0 } }
    );
    if (!res.ok) return;
    const json = await res.json() as { result?: { id?: string }; product?: Record<string, unknown> };
    if (json.result?.id !== 'product_found' || !json.product) return;
    const imageUrl = (json.product.image_front_url ?? json.product.image_url) as string | undefined;
    if (imageUrl) await updateBarcodeCacheImage(barcode, imageUrl);
  } catch { /* best-effort, no propagar */ }
}
```

**Mapeo de `BarcodeCache` → `BarcodeLookupResult`:**
```ts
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
```

Nota: `cache.source` puede ser `'sepa'` — actualizar el tipo `source` en `barcode-lookup.types.ts` para incluirlo (ver T8).

---

## Grupo 4 — Tipos

### T8. Actualizar `barcode-lookup.types.ts`

Agregar `'sepa'` al union de `source`:
```ts
source: 'open-facts' | 'upcitemdb' | 'ez-catalog' | 'sepa';
```

---

## Grupo 5 — SEPA seed script

### T9. `scripts/seed-barcode-cache-sepa.ts`

Script ejecutable con `bun run scripts/seed-barcode-cache-sepa.ts`.

**Flujo:**
1. Descarga el ZIP de SEPA desde la URL pública.
2. Extrae `productos.csv` en memoria o en `/tmp`.
3. Parsea línea a línea con separador `|`.
4. Procesa en bloques de 500 con `prisma.barcodeCache.createMany({ data, skipDuplicates: true })`.
5. Log de progreso cada 5000 registros.
6. Al finalizar: imprimir total de filas procesadas e insertadas.

**Campos del CSV → tabla:**
| CSV | `barcode_cache` |
|-----|-----------------|
| `id_producto` | `barcode` |
| `descripcion` | `name` |
| `marca` | `brand` |
| `presentacion` | `quantity` |
| (no existe) | `imageUrl = null` |
| (fijo) | `source = 'sepa'` |

**Filtros de calidad:**
- Saltar filas donde `id_producto` no sea numérico o tenga longitud < 8.
- Saltar filas donde `descripcion` esté vacía.
- `name`: `trim()` + capitalizar primera letra si está todo en mayúsculas.

---

## Grupo 6 — Audit y cierre

### T10. Audit `agent-os/audits/barcode-cache.md`
Correr `/audit` con el nuevo template antes de mergear.

### T11. Commit + bump versión + tag
```
feature: barcode cache — cache-first lookup, SEPA seed, lazy image enrichment
```
Versión: v0.77.0

---

## Orden sugerido de ejecución

```
T1 → T2 → T3+T4+T5 (paralelo) → T6 → T8 → T7 → T9 → T10 → T11
```

---

## Consideraciones futuras (fuera de scope)

- **Imágenes de usuarios en cache:** las URLs de Supabase Storage son por-tenant (bucket privado); para compartirlas cross-tenant habría que copiarlas a un bucket público de la plataforma al guardar. Scope de otra rama.
- **Moderación de contenido para imágenes de usuarios:** si en algún momento se aceptan imágenes de usuarios en cache compartido, usar Google Cloud Vision SafeSearch (1000 req/mes gratis, luego ~$1.50/1000). No aplica en esta rama.
- **Refresh periódico de SEPA:** el mismo script corre mensualmente (cron o manual). No es urgente — los EANs de productos masivos son estables.
