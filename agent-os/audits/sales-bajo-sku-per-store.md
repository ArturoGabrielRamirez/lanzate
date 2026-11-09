# Bajo (Órdenes y stock): el SKU es único en toda la base, no por tienda

**Estado: implementado (2026-11-09).** Se siguió el plan; ver "Lo que cambió al implementar".

Auditoría: `sales-full-audit-2026-10-28.md`, sección "⚪ Bajos (resumen)" → "Órdenes y stock". La línea dice: *"`ProductVariant.sku` es `@unique` en toda la base, no por tienda (`prisma/schema.prisma`): dos tiendas distintas no pueden usar el mismo SKU, y la segunda recibe un error de 'ya existe' sobre algo que no puede ver."* Hallazgo del 2026-11-09.

Docs relacionados: [`sales-bajo-archived-variant-stock.md`](sales-bajo-archived-variant-stock.md) (decisión 6: archivar libera el SKU como `<sku>~del~<id>`; eso sigue igual).

> **Para quien implemente:** antes de tocar nada, volvé a leer `ProductVariant` en `prisma/schema.prisma`, los cuatro caminos que crean variantes (abajo) y `action-wrapper.ts`. Otra sesión puede haberlos cambiado desde el 2026-11-09.

---

## El problema, en simple

Dos comercios distintos no pueden tener el mismo SKU (por ejemplo `REMERA-M`). El segundo que lo carga recibe "Ya existe un registro con este sku" sobre una variante de otra tienda, que no puede ver ni buscar. Además le dice que ese SKU existe en algún lado: una pista mínima sobre el catálogo de otro.

## Decisiones

El usuario eligió la **opción A** (2026-11-09):

1. `ProductVariant` gana `storeId` (FK a `Store`, `onDelete: Cascade`, como el resto), copiado del producto al crear la variante. Un producto nunca cambia de tienda, así que no hace falta mantenerlo sincronizado.
2. La unicidad pasa a `@@unique([storeId, sku])`; se saca el `@unique` global.
3. Dentro de una misma tienda el SKU sigue sin poder repetirse.
4. Todos los caminos que crean variantes ponen `storeId`; el campo es obligatorio en Prisma, así que el compilador lo exige.

## Auditoría contra el código

| Lo que dice la auditoría | Lo que hay hoy | ¿Sigue? |
|---|---|---|
| `ProductVariant.sku` es `@unique` en toda la base | `schema.prisma:920` `sku String @unique`, más `@@index([sku])` en `:974`. `ProductVariant` no tiene `storeId` (lo tiene `Product`) | Sí |
| La segunda tienda recibe "ya existe" | `action-wrapper.ts:119-126`: un P2002 se traduce a `global.prisma.uniqueConstraint` ("Ya existe un registro con este {field}") con la columna `sku` | Sí |

Datos en dev (consulta del 2026-11-09): 102 variantes, ninguna sin producto, ningún par `(store_id, sku)` repetido (no puede haberlo: hoy es único global).

### Todos los caminos revisados

**Crean variantes (hay que pasar `storeId`):**

| Camino | Archivo | De dónde sale la tienda |
|---|---|---|
| Crear producto (formulario) | `features/products/data/create-full-product.data.ts:98` | `input.storeId` |
| Guardar el formulario de edición (variante nueva) | `features/products/data/update-full-product.data.ts:245` | `productRecord.storeId` (ya lo lee en `:197`) |
| Duplicar producto | `features/products/data/duplicate-full-product.data.ts:108` | `storeId` (parámetro, ya validado contra el original) |
| Lanzatito (IA) | `features/ai-assistant/data/create-product-from-ai.data.ts:53` | `input.storeId` |

`backup/` está excluido de `tsconfig` y no se toca. No hay seeds (`prisma/` solo tiene el esquema y las migraciones). Los tests que crean variantes con Prisma (unos 75 `productVariant.create`/`createMany` y `product.create` con `variants: { create }`, la mayoría `*.dbtest.ts` o `*.integration.test.ts`) tienen que sumar `storeId`; el compilador los encuentra todos.

**Cambian el SKU de una variante que ya existe** (la tienda no cambia, no hay nada que hacer): `update-full-product.data.ts:233` (variante que se mantiene), `update-variant.data.ts:19` ("Editar variante"), `archive-variants.data.ts:36` (SQL que lo reescribe a `<sku>~del~<id>` con `deleted_sku IS NULL`; sigue liberándolo dentro de la tienda, y como `<id>` es único no puede chocar).

**Leen por SKU:** ninguna lectura busca una variante por SKU en toda la base.
- Búsqueda del panel (`build-product-where.ts:49`, `contains` insensible): ya filtrada por tienda.
- Escáner del POS (`get-variant-by-barcode.data.ts`): busca por `barcode`, filtrado por `product.storeId`.
- `update-full-product.data.ts:219-220` arma `existingBySku` con las variantes **de ese producto**.
- `create-full-product.data.ts:169` cruza el inventario explícito por `variantSku`, dentro del mismo input.
- Tienda, analytics y snapshots de órdenes (`variantSkuSnapshot`) solo muestran el SKU.
- No hay import/export de productos por CSV.

**Validación previa de SKU repetido:** no hay ninguna. El error sale siempre del índice (P2002) y lo traduce `actionWrapper`. La clave `products.errors.variantSkuExists` (`PRODUCT_ERROR_MESSAGES.VARIANT_SKU_EXISTS`) existe pero nadie la usa.

**Mensaje con el índice compuesto:** con `@prisma/adapter-pg` el P2002 trae las columnas de la base (`uniqueViolationFields`, `unique-violation.ts`), y `actionWrapper` toma la primera. Con `(store_id, sku)` diría "Ya existe un registro con este store_id". Hay que reconocer ese choque y dar el mensaje del SKU.

**Índice `@@index([sku])`:** ninguna consulta busca por SKU exacto sin tienda (la búsqueda es `contains`, que no usa el índice). El único compuesto `(store_id, sku)` cubre las búsquedas por tienda y SKU. Se saca.

**Integridad producto ↔ tienda:** nada en la base obliga a que `product_variants.store_id` sea igual a `products.store_id` (haría falta una FK compuesta `(product_id, store_id)`). Los cuatro caminos lo copian del producto y un producto no cambia de tienda; ver "Fuera de alcance".

## Cambio

1. **`prisma/schema.prisma`, `ProductVariant`:**
   - `sku String` (sin `@unique`), `storeId String @map("store_id")`, `store Store @relation(fields: [storeId], references: [id], onDelete: Cascade)`;
   - `@@unique([storeId, sku])` en lugar de `@@index([sku])`;
   - el comentario de `deletedSku` deja de decir "unique across the whole database".
   - `Store` gana `productVariants ProductVariant[]`.
2. **Migración `<fecha>_variant_sku_unique_per_store`** (creada con `--create-only` y editada a mano, aplicada con `migrate deploy`):
   1. `ADD COLUMN store_id TEXT` (nullable);
   2. `UPDATE product_variants v SET store_id = p.store_id FROM products p WHERE p.id = v.product_id`;
   3. `SET NOT NULL`;
   4. `DROP INDEX product_variants_sku_key` y `product_variants_sku_idx`;
   5. `CREATE UNIQUE INDEX product_variants_store_id_sku_key ON (store_id, sku)`;
   6. FK `product_variants_store_id_fkey` → `stores(id)` `ON DELETE CASCADE ON UPDATE CASCADE`.
3. **Los cuatro caminos de la tabla** pasan `storeId`. En `update-full-product.data.ts`, si `productRecord` es `null` se rechaza con `PRODUCT_ERROR_MESSAGES.NOT_FOUND` antes de crear (hoy fallaría en la FK).
4. **`features/global/utils/action-wrapper.ts`:** en `P2002`, si `isUniqueViolationOn(error, ['storeId', 'sku'])` → `PRODUCT_ERROR_MESSAGES.VARIANT_SKU_EXISTS`, antes del mensaje genérico (mismo helper que usa `cancel-order.service.ts` para su choque de número).
5. **`messages/es.json` / `en.json`:** `products.errors.variantSkuExists` pasa a "Ya existe una variante con este SKU en tu tienda" / "A variant with this SKU already exists in your store".
6. **Comentarios:** `archive-variants.data.ts` (JSDoc "unique across the whole database") pasa a "único por tienda".

### Tests

- `__tests__/features/global/utils/action-wrapper.test.ts` (existente): un P2002 con `driverAdapterError.cause.constraint.fields = ['store_id', 'sku']` → `products.errors.variantSkuExists`; un P2002 de otro índice compuesto con `store_id` sigue con el mensaje genérico.
- Nuevo `__tests__/features/products/variant-store-id.test.ts` (Prisma mockeado, tx falso que registra los `productVariant.create`): crear producto, duplicar, variante nueva al editar e IA pasan el `storeId` de la tienda.
- Los tests que crean variantes con Prisma suman `storeId` (solo para que compilen); los `*.dbtest.ts` no se corren.

**Tests existentes que tienen que seguir pasando:** `action-wrapper.test.ts`, `update-full-product-lock-order.test.ts`, `create-product-form.test.ts`, `archive-or-delete-variant.test.ts`, `archive-or-delete-product.test.ts`, `bun run test products`.

## Documentación (al terminar)

- **Este doc:** `Estado` a `implementado (fecha)`, más "Lo que cambió al implementar".
- **`sales-full-audit-2026-10-28.md`:** la línea del bajo pasa a ✅ **Hecho (fecha)** con link y sección de prueba manual; el contador de bajos pendientes (tablero/roadmap) se actualiza sobre lo que haya en ese momento.
- **`sales-bajo-archived-variant-stock.md`:** la decisión 6 dice que el SKU es único en toda la base; se agrega una nota de que desde este cambio es por tienda (liberarlo sigue haciendo falta dentro de la tienda).
- **`pos-manual-test-plan.md`:** sección nueva **SK** (prefijo sin uso): mismo SKU en dos tiendas, repetido en la misma tienda (mensaje), SKU de una variante archivada reutilizable, duplicar producto, escáner del POS.

## Fuera de alcance

- **FK compuesta `(product_id, store_id)` → `products(id, store_id)`:** garantizaría en la base que la variante y su producto son de la misma tienda. Hoy ningún camino mueve un producto de tienda; se puede sumar si eso cambia.
- **Duplicar dos veces el mismo producto** sigue chocando (`<sku>-copia` ya existe en la tienda); ahora el mensaje lo dice claro. No cambia con este bajo.
- **El código de barras** (`barcode`) no es único (ni global ni por tienda) y no se toca.
- Usar `product_variants.store_id` en lugar del `JOIN products` en las consultas que ya lo hacen (`lock-branches-for-stock.data.ts`, etc.): funcionan igual, no es este bajo.

## Lo que cambió al implementar

- **Migración `20261109200000_variant_sku_unique_per_store`:** `prisma migrate dev --create-only` no corre en esta terminal (no interactiva), así que se escribió a mano y se comparó con `prisma migrate diff` (base → esquema): mismos pasos que genera Prisma más el relleno. `migrate status` estaba limpio antes (sin drift de otras sesiones). Se aplicó en dev con `migrate deploy` y después `migrate diff` da vacío. Las 102 variantes de dev se rellenaron desde su producto.
- **Comprobado contra la base** (transacción con rollback, sin dejar filas): el mismo SKU en dos tiendas se crea; repetido en la misma tienda falla con P2002 sobre `["store_id", "sku"]`, que `isUniqueViolationOn(error, ['storeId', 'sku'])` reconoce.
- **`update-full-product.data.ts`:** el `productRecord` que ya se leía para la sucursal principal ahora se exige (si el producto no existe, `NOT_FOUND` antes de crear).
- **Tests de base que crean variantes:** 44 archivos (`*.integration.test.ts`, `*.dbtest.ts` y tres de `features/product-expiry/__tests__/`) suman `storeId: <producto>.storeId` o `store: { connect }` solo para compilar. Los `*.dbtest.ts` no se corrieron.
- **Tests:** `variant-store-id.test.ts` (4, Prisma mockeado) y 2 casos nuevos en `action-wrapper.test.ts`; pasan, igual que `bun run test products ai-assistant` (salvo `analytics-top-products.test.tsx`, que entra por el filtro "products" y falla por "Found multiple elements with the role button and name Ver más": es de la pantalla de analytics, no toca nada de este cambio). Contra la base de dev, de a uno (`--jobs 1`), pasan `create-product-initial-batch`, `product-stock-edit`, `unlimited-stock-per-variant` y `sale-round-trips`; en paralelo `product-stock-edit` puede fallar por `EMAXCONNSESSION` (el pool de Supabase), no por el cambio.
- `tsc` sin errores nuevos (solo los 5 de `.next/dev/types/validator.ts`). `eslint` limpio en lo tocado salvo 4 errores viejos de `create-pos-order.data.dbtest.ts` (variables sin uso y `any`), que no son de estas líneas.
- **Después de aplicar la migración, el cliente de Prisma de un servidor de desarrollo ya levantado no conoce `storeId`:** crear una variante desde ese proceso falla hasta reiniciarlo (después del `prisma generate`).
