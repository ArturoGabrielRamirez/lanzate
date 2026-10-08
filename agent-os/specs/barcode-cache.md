# Spec: Barcode Cache (`feature/barcode-cache`)

## Contexto

La cadena de APIs de barcode lookup (`lookupBarcodeService`) cubre bien alimentos y productos internacionales, pero:
- Productos argentinos de marcas locales (Magistral, Magiclick, CERIUM) quedan sin cobertura.
- Cada lookup paga latencia de red (~2-4 APIs en cascada) aunque el producto ya fue buscado antes.

La solución es una cache compartida entre tenants. Cada lookup exitoso se almacena; el próximo comercio que escanea el mismo código lo obtiene al instante, sin llamada externa.

---

## Objetivos

1. **Cache-first lookup:** consultar `BarcodeCache` antes de tocar APIs externas.
2. **Auto-populate:** guardar en cache cada hit de API externa.
3. **Cobertura local desde el inicio:** seed con dataset SEPA (~70K productos argentinos).
4. **Imagen lazy:** si el registro en cache no tiene imagen, enriquecerla en segundo plano tras devolver el resultado.

---

## Lo que NO entra en esta rama

- UI para administrar o moderar la cache.
- Guardar productos creados manualmente (riesgo de datos sucios).
- Rate limiting por tienda (el server action ya actúa de barrera).
- Sugerencia de rangos de precio entre locales → `feature/price-intelligence`.

---

## Modelo de datos

### `BarcodeCache`

```prisma
model BarcodeCache {
  barcode     String   @id          // EAN-13 u otros formatos; valor normalizado (trim, sin espacios)
  name        String
  brand       String?
  description String?
  imageUrl    String?
  quantity    String?              // "3 l", "330 ml", "x6 unidades"
  source      String               // 'open-facts' | 'upcitemdb' | 'ez-catalog' | 'sepa'
  hitCount    Int      @default(1) // cuántas veces se buscó este barcode (telemetría)
  createdAt   DateTime @default(now())
  updatedAt   DateTime @updatedAt

  @@map("barcode_cache")
}
```

**Decisiones:**
- `barcode` como PK (no `id` autoincrement): un EAN es naturalmente único y se busca siempre por este campo.
- `source` como `String` (no enum Prisma): evita migración adicional si se agrega otra fuente.
- `hitCount`: incrementar en cada cache hit para saber qué productos son más buscados.

---

## Flujo de lookup actualizado

```
lookupBarcodeService(barcode)
  │
  ├─ 1. findBarcodeCache(barcode)
  │       ├─ HIT con imageUrl → retornar inmediatamente ✅
  │       ├─ HIT sin imageUrl → retornar resultado + disparar enrichBarcodeImageAsync() en background
  │       └─ MISS → continuar
  │
  ├─ 2. Fallback chain (igual que antes)
  │       ├─ [779*] ezCatalog first
  │       ├─ openFacts
  │       ├─ upcItemdb
  │       └─ ezCatalog
  │
  └─ 3. HIT de API → saveBarcodeCache(result) → retornar resultado
         MISS total → retornar null
```

### Enrichment lazy de imagen (`enrichBarcodeImageAsync`)

Cuando el cache hit tiene `imageUrl = null`:
1. Llamar a Open Facts para obtener solo el campo imagen (`fields=image_front_url,image_url`).
2. Si devuelve imagen → `updateBarcodeCache(barcode, { imageUrl })` (upsert parcial).
3. Fire-and-forget: no bloquea el retorno al cliente.

Esto significa que el primer usuario que escanea un código SEPA paga ~300ms extra (Open Facts solo para imagen), y todos los siguientes ya tienen imagen en cache.

---

## Capa de datos

### `find-barcode-cache.data.ts`
```ts
findBarcodeCache(barcode: string): Promise<BarcodeCache | null>
// prisma.barcodeCache.findUnique({ where: { barcode } })
// + incrementar hitCount en el mismo query (updateOne) o con una tx ligera
```

### `save-barcode-cache.data.ts`
```ts
saveBarcodeCache(result: BarcodeLookupResult & { barcode: string }): Promise<void>
// prisma.barcodeCache.upsert({ where: { barcode }, create: {...}, update: {...} })
// update solo sobreescribe si el nuevo valor no es null (preserva datos de calidad)
```

### `update-barcode-cache-image.data.ts`
```ts
updateBarcodeCacheImage(barcode: string, imageUrl: string): Promise<void>
// prisma.barcodeCache.update({ where: { barcode }, data: { imageUrl } })
```

---

## SEPA seed script

**Archivo:** `scripts/seed-barcode-cache-sepa.ts`

**Flujo:**
1. Descarga el ZIP del día desde `https://datos.produccion.gob.ar/dataset/sepa-precios` (link directo al último ZIP disponible).
2. Extrae `productos.csv` (separador `|`).
3. Parsea línea a línea:
   ```
   id_producto → barcode
   descripcion → name  (trim + title-case básico)
   marca       → brand (trim)
   presentacion → quantity (trim)
   imageUrl    → null (SEPA no tiene)
   source      → 'sepa'
   ```
4. Upsert en batch (`createMany` con `skipDuplicates: true`) — bloques de 500 para no explotar memoria.
5. Log de progreso cada 5000 registros.

**Ejecución:**
```bash
bun run scripts/seed-barcode-cache-sepa.ts
```

**Política de actualización:** one-time para el seed inicial. Refresh mensual opcional con el mismo script (el upsert es idempotente).

**Nota imagen:** registros SEPA quedan con `imageUrl = null`. El enrichment lazy los cubre en el primer lookup real.

---

## Privacidad / legal

- `BarcodeCache` almacena datos de **catálogo de producto** (EAN, nombre, marca, presentación) — no datos de usuarios, no precios.
- Compartir entre tenants: ✅ sin problema. Un EAN es un identificador de producto universal.
- Opt-out implícito es correcto: el usuario usa el lookup para su propio beneficio; que el resultado mejore la cobertura de la plataforma es un beneficio colateral alineado con el servicio.
- TOS: mencionar en los TOS que la plataforma puede usar datos de catálogo en forma agregada para mejorar el servicio (pendiente, fuera del scope de esta rama).

---

## Archivos a crear / modificar

### Nuevos
| Archivo | Qué hace |
|---------|----------|
| `prisma/migrations/YYYYMMDD_add_barcode_cache/migration.sql` | Crea tabla `barcode_cache` |
| `features/products/data/find-barcode-cache.data.ts` | Lookup en cache |
| `features/products/data/save-barcode-cache.data.ts` | Upsert en cache |
| `features/products/data/update-barcode-cache-image.data.ts` | Update parcial de imagen |
| `scripts/seed-barcode-cache-sepa.ts` | Seed desde SEPA |

### Modificados
| Archivo | Cambio |
|---------|--------|
| `prisma/schema.prisma` | Agregar modelo `BarcodeCache` |
| `features/products/services/lookup-barcode.service.ts` | Cache-first + save on hit + enrichment lazy |
| `features/products/data/index.ts` | Exportar nuevas funciones |

### Sin cambios
- `features/products/actions/lookup-barcode.action.ts` — el service absorbe todo
- `features/products/types/barcode-lookup.types.ts` — sin cambios
- Componentes / UI — sin cambios

---

## Estimación

~80-100 líneas nuevas de código + 1 migración Prisma + script de seed (~80 líneas).
Rama pequeña, bajo riesgo (no modifica lógica existente, solo agrega un paso previo).
