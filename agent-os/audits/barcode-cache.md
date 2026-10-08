# Audit: Barcode Cache

| Campo | Valor |
|-------|-------|
| Feature | Barcode Cache — cache compartida cross-tenant |
| Rama | `feature/barcode-cache` |
| Versión | v0.77.0 |
| Fecha de audit | 2026-10-08 |
| Auditado por | Claude Sonnet 4.6 |
| Reviewer | Pendiente |

### Actores del sistema

| Actor | Acceso esperado |
|-------|----------------|
| Owner / Manager / Employee | Disparan lookup via `lookupBarcodeAction` al escanear un código de barras |
| Usuario anónimo | No debería poder disparar la action — ver ⚠️ en Auth |
| Sistema (background) | `enrichBarcodeImageAsync` corre en background post-respuesta |

### Entidades principales

- `BarcodeCache` — nueva tabla, sin relaciones FK (diseño intencional: cross-tenant)

---

## 0. Resumen ejecutivo

Feature completa dentro del scope acordado. Agrega una capa de cache compartida entre tenants que intercepta el lookup de barcode antes de tocar APIs externas: si el código ya fue buscado antes (por cualquier comercio), se retorna al instante desde DB. Los hits de API externa se guardan automáticamente. Las entradas SEPA que no tienen imagen disparan una llamada a Open Facts en background para enriquecerlas la primera vez. El riesgo principal es el mismo que traía la rama anterior: `lookupBarcodeAction` no tiene `requireAuth` — bajo riesgo porque no expone datos sensibles ni realiza mutaciones de negocio.

**Fixes post-audit (encontrados en testing manual):**
- Script SEPA reescrito: estructura real es ZIP externo → 17 ZIPs anidados por cadena, no un único CSV plano. URL corregida a URLs por día de semana. Error handling para ZIPs corruptos.
- Seed ejecutado: **77,190 barcodes** cargados en `barcode_cache` (SEPA). Productos argentinos masivos (Ayudín, Blem, etc.) ahora disponibles desde cache.
- `import { prisma }` (named export) en lugar de `import prisma` (default) en los tres data files.
- `handleBarcodeLookup`: agregado `trigger()` post-setValue para que RHF actualice `isValid` y el botón Next se desbloquee.
- `handleBarcodeLookup`: skip de quantity si el número ya está en el nombre (datos SEPA traen el tamaño dentro de la descripción, e.g. "BLEM PISOS 800 ML.").

Ninguno de estos fixes cambia la arquitectura ni los riesgos identificados en el audit.

---

## 1. Doc vs Spec

| Requisito especificado | Estado | Notas |
|------------------------|--------|-------|
| Modelo `BarcodeCache` con barcode PK, name, brand, description, imageUrl, quantity, source, hitCount | ✅ | Implementado en schema.prisma + migración |
| `findBarcodeCache` — lookup con hitCount increment | ✅ | fire-and-forget increment |
| `saveBarcodeCache` — upsert preservando campos non-null | ✅ | Spread condicional por campo |
| `updateBarcodeCacheImage` — update parcial para enrichment | ✅ | |
| Cache-first en `lookupBarcodeService` | ✅ | Paso 1 antes de cualquier API externa |
| Save on hit (fire-and-forget) | ✅ | `void saveBarcodeCache(...)` |
| Enrichment lazy: cache hit sin imagen → Open Facts en background | ✅ | `void enrichBarcodeImageAsync(...)` |
| Agregar `'sepa'` a `BarcodeLookupResult['source']` | ✅ | barcode-lookup.types.ts |
| Script SEPA seed con batches de 500, skipDuplicates | ✅ | scripts/seed-barcode-cache-sepa.ts |

**Gaps detectados:** ninguno. Todos los requisitos del spec están implementados.

---

## 2. Auth y Permisos

| Check | Estado | Notas |
|-------|--------|-------|
| Todas las server actions tienen `requireAuth` | ⚠️ | `lookupBarcodeAction` no tiene `requireAuth` — arrastrado de la rama anterior |
| Todas las actions con scope de tienda tienen `requireStoreAccessForAction` | N/A | Esta action no requiere scope de tienda |
| Las pages/layouts tienen `requireStoreAccess` o equivalente | N/A | No hay pages nuevas |
| Los permisos granulares están correctamente aplicados | N/A | No aplica a barcode lookup |
| Un employee sin permisos no puede acceder directamente por URL | N/A | No hay URL nueva |
| Las actions no asumen que el frontend validó | ✅ | El service normaliza y valida el barcode |
| Tiendas con `deletedAt` o `isEnabled = false` están bloqueadas | N/A | No aplica |

### Jerarquía de roles
N/A — `BarcodeCache` no tiene ownership; es cross-tenant por diseño.

**Evaluación del riesgo de `lookupBarcodeAction` sin auth:**
El endpoint solo hace lectura de catálogo público (nombres de productos, marcas) y escribe datos de catálogo no sensibles en cache. No expone datos de usuarios, precios, ni stock. El impacto real de un llamado no autenticado es mínimo — alguien podría poblar la cache, lo cual es en realidad un beneficio. Se mantiene como ⚠️ pero no bloquea merge.

---

## 3. Flujos principales (Happy Path)

| Flujo | Estado | Notas |
|-------|--------|-------|
| Cache hit con imagen → retorno inmediato | ✅ | |
| Cache hit sin imagen → retorno + enrich background | ✅ | `void enrichBarcodeImageAsync` |
| Cache miss → API chain → save → retorno | ✅ | |
| Cache miss → API chain completa falla → retorno null | ✅ | |
| Seed SEPA: parse + batch upsert + log progreso | ✅ | Verificado en código |

---

## 4. Estados límite y edge cases

| Caso | Estado | Notas |
|------|--------|-------|
| Barcode vacío → retorna null sin DB hit | ✅ | `if (!normalized) return null` |
| Barcode con espacios → normalizado con trim+replace | ✅ | |
| Barcode no encontrado en ninguna fuente → null | ✅ | |
| `enrichBarcodeImageAsync` lanza excepción | ✅ | try/catch, best-effort |
| `saveBarcodeCache` lanza excepción (fire-and-forget) | ⚠️ | Error silenciado sin log; para una cache es aceptable, pero un log de error sería útil en prod |
| Upsert concurrente del mismo barcode | ✅ | Upsert es idempotente |
| Fila SEPA con barcode inválido o nombre vacío | ✅ | Filtros en `parseSepaRow` |
| Re-run del script SEPA | ✅ | `skipDuplicates: true`, idempotente |
| `updateBarcodeCacheImage` sobre barcode que no existe en cache | ⚠️ | Prisma lanzaría `RecordNotFound` — pero en la práctica solo se llama desde `enrichBarcodeImageAsync` que a su vez solo se llama cuando hubo un cache hit, por lo que el registro siempre existe |

---

## 5. Lógica de negocio y coherencia

| Check | Estado | Notas |
|-------|--------|-------|
| El flujo tiene sentido de punta a punta | ✅ | Cache-first es el patrón estándar para este tipo de lookup |
| Upsert no sobreescribe campos con null | ✅ | Preserva la calidad del dato más rico |
| `cacheToResult` castea `source` correctamente | ✅ | `'sepa'` fue agregado al union type |
| hitCount como telemetría | ✅ | Útil para saber qué productos son más buscados; no bloquea nada si falla |
| Enrichment lazy: solo se dispara cuando `imageUrl === null` | ✅ | No hay llamadas innecesarias a Open Facts para entradas que ya tienen imagen |
| Las reglas de negocio están en el service (no en la action) | ✅ | Action es un thin wrapper |

**Inconsistencias detectadas:**
- Para barcodes con prefijo 779 (argentinos), si ez-catalog retorna null en el primer intento, la cadena principal lo vuelve a llamar al final. Esto es un bug preexistente de la rama `feature/barcode-lookup`, no introducido aquí. Impacto: 1 llamada extra a ez-catalog para ciertos productos argentinos no encontrados.

---

## 6. Integridad de datos

| Check | Estado | Notas |
|-------|--------|-------|
| Operaciones con múltiples writes usan transacción | N/A | Cada write es independiente; no hay secuencia que deba ser atómica |
| Las migraciones son idempotentes | ✅ | `CREATE TABLE` puro, sin drops |
| Las migraciones no borran datos | ✅ | |
| Foreign keys con `onDelete` definido | N/A | `BarcodeCache` no tiene FK por diseño |
| No hay rutas que creen registros huérfanos | ✅ | |
| Campos `Decimal` serializados correctamente | N/A | No hay campos Decimal |

---

## 7. POS (Punto de Venta)

N/A — esta feature no toca stock, precios, productos ni variantes del flujo de venta.

---

## 8. Multi-sucursal

N/A — `BarcodeCache` es global por diseño. No tiene `branchId` ni `storeId`. Correcto.

---

## 9. UX y estados de interfaz

| Check | Estado | Notas |
|-------|--------|-------|
| Botón Next se desbloquea tras barcode lookup | ✅ | Fix post-audit: `trigger()` fuerza revalidación de RHF |
| Quantity no se duplica en el nombre | ✅ | Fix post-audit: skip si el número ya está en el nombre |
| Cache hit es transparente para el usuario | ✅ | Mismo toast de éxito, formulario pre-llenado igual |
| Cache miss (API fallback) idéntico al flujo anterior | ✅ | |

---

## 10. Internacionalización (i18n)

N/A — no hay strings nuevos visibles al usuario.

---

## 11. Rendimiento y queries

| Check | Estado | Notas |
|-------|--------|-------|
| No hay N+1 queries | ✅ | 1 `findUnique` + 1 `update` (hitCount) por cache hit |
| Campos seleccionados son los necesarios | ✅ | `findUnique` sin select trae todo — tabla pequeña (12 campos), aceptable |
| Las queries de listas tienen paginación | N/A | No hay listados de cache |
| Los índices cubren los campos más consultados | ✅ | `barcode` es PK → index automático |
| `findBarcodeCache` hace 2 queries en lugar de 1 | ⚠️ | `findUnique` + `update` separados. Se podría hacer con `$transaction` o `upsert` con `update: { hitCount: increment }`, pero el impacto es mínimo |
| save y enrich son fire-and-forget | ✅ | No bloquean la respuesta al usuario |
| SEPA seed: batches de 500, `createMany` | ✅ | Eficiente en memoria y en llamadas a DB |

---

## 12. Deuda técnica generada

| Ítem | Prioridad | Rama sugerida | Fix sugerido |
|------|-----------|---------------|--------------|
| `lookupBarcodeAction` sin `requireAuth` | MEDIA | `feature/permissions-audit` | Agregar `requireAuth` — arrastrado de rama anterior |
| Double ez-catalog para prefijo 779 (bug previo) | BAJA | `feature/barcode-cache-v2` | Eliminar ez-catalog del final de la cadena si ya se intentó por el prefijo |
| `findBarcodeCache`: 2 queries en vez de 1 | BAJA | `feature/barcode-cache-v2` | Usar `prisma.$transaction` o rediseñar como `upsert` con increment |
| `saveBarcodeCache` fire-and-forget sin log de error | BAJA | `feature/barcode-cache-v2` | Agregar `console.error` dentro del catch para visibilidad en prod |
| URL del ZIP de SEPA hardcodeada | BAJA | `feature/barcode-cache-v2` | Mover a variable de entorno `SEPA_ZIP_URL` |

---

## Resultado final

| Sección | Estado general | Issues abiertos |
|---------|---------------|-----------------|
| 0. Resumen ejecutivo | ✅ | — |
| 1. Doc vs Spec | ✅ | Sin gaps |
| 2. Auth y Permisos | ⚠️ | `lookupBarcodeAction` sin requireAuth (heredado) |
| 3. Flujos principales | ✅ | — |
| 4. Edge cases | ✅ | saveBarcodeCache silencia errores (aceptable para cache) |
| 5. Lógica de negocio | ✅ | Double ez-catalog para 779 (bug heredado) |
| 6. Integridad de datos | ✅ | — |
| 7. POS | N/A | — |
| 8. Multi-sucursal | N/A | — |
| 9. UX | ✅ | — |
| 10. i18n | N/A | — |
| 11. Rendimiento | ✅ | 2 queries en findBarcodeCache (menor) |
| 12. Deuda técnica | ⚠️ | 5 ítems documentados, todos BAJA/MEDIA |

**Decisión de merge:** ⚠️ Merge con deuda documentada

No hay ❌ bloqueantes. Los ⚠️ son todos heredados o de impacto mínimo. Rama lista para merge → dev → v0.77.0.
