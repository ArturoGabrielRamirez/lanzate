# M25 (resto) — El stock total del panel suma sucursales cerradas

**Estado: implementado (2026-11-04).** Se siguió el plan tal cual, incluido el hallazgo relacionado (`get-variant-admin-detail.data.ts`) confirmado por el usuario. Diferencias respecto del plan al final, en "Lo que cambió al implementar".

Auditoría: `sales-full-audit-2026-10-28.md`, M25 (nota "⏳ Hallazgo, verificado 2026-10-31") y la fila M25 de "Qué queda: código" (línea 102). Plan original: `sales-m25-storefront-availability.md` (sección "Fuera de este punto": *"El 'disponible' del panel del comerciante (`totalStock` sigue sumando sucursales archivadas)."*). También está trazado, con más detalle de scope, en `docs/inventory-availability.md`, hallazgo 3, "Qué quedó fuera de alcance": *"No se corrigió el bug preexistente de `totalStock` (...) requiere revisar todos los consumidores de `totalStock` antes de tocar su semántica, lo cual es scope creep para este punto puntual."* Esta vez sí se revisaron: ver la sección de abajo.

> **Para quien implemente:** antes de tocar nada, volvé a leer los tres archivos citados (líneas exactas abajo). Otra sesión puede haber tocado algo desde el 2026-11-04.

---

## Auditoría contra el código (revisado 2026-11-04)

| Lo que dice la auditoría | Hoy en el código | ¿Sigue? |
|---|---|---|
| `get-product-admin-detail.data.ts:79` suma `totalStock` sin filtrar sucursal | `inventory` se incluye sin `where` (línea 39-46); `totalStock: v.inventory.reduce(...)` en la línea 79 suma todo, incluidas sucursales con `deletedAt` no nulo | ✅ Sigue |
| `get-product-admin-variants.data.ts:45` mismo problema | `inventory` sin `where` (línea 23-29); línea 45 suma todo igual | ✅ Sigue |
| `get-products.data.ts:158` mismo problema | `inventory` sin filtro de sucursal (solo filtra por `branchId` si se pidió, línea 85-86); `branch` ya trae `deletedAt` seleccionado (línea 92, comentario explícito de que se trae "sin filtrar" a propósito) pero `totalStock` en la línea 158 sigue sumando todo | ✅ Sigue |
| "Editar producto" sí filtra | `get-product-for-edit.data.ts:25`: `inventory: { where: { branch: { deletedAt: null } }, ... }` — es el patrón a copiar | Confirmado, sin cambios |
| "Pesa poco si al cerrar la sucursal su stock se movió o se descartó" | `branch-delete.data.ts`/el flujo de archivado de sucursal (`stockResolution`) ya mueve o descarta el stock al cerrar una sucursal (ver `docs/branch-delete.md`); lo que queda hoy en `VariantInventory` de una sucursal cerrada es, en el caso normal, remanente de antes de ese flujo o filas en 0 | Sin cambios, contexto únicamente |

No se encontró ningún commit nuevo sobre estos tres archivos desde el 2026-10-30 (`git log` sobre cada uno): el hallazgo sigue exactamente donde lo dejó el plan de M25.

### Hallazgo relacionado, fuera de los 3 archivos citados por la auditoría — incluido (confirmado por el usuario, 2026-11-04)

- **`get-variant-admin-detail.data.ts:83`** (la página de detalle de una sola variante, `AdminVariantDetail`) tiene el mismo patrón exacto: `inventory` se incluye sin `where` (línea 46-53) y `totalStock` suma todo (línea 83). No estaba citado en la nota de la auditoría (que solo nombra los 3 archivos de arriba), pero es el mismo bug. El usuario confirmó incluirlo en este mismo plan.

---

### Todos los caminos revisados

**Quién llama a cada función y para qué:**

- `getProductAdminDetailData` → `getProductAdminDetailService` → la página de detalle de producto del panel (`product-admin-timeline-fetcher.tsx`, `product-identity-card.tsx`, `product-pricing-card.tsx`, `product-inventory-card.tsx`, `variant-card-row.tsx`, `product-timeline-full.tsx`/`product-status-timeline.tsx`). Todos leen `product.totalStock` o `variant.totalStock` ya calculados; ninguno vuelve a sumar `inventory` por su cuenta.
- `getProductAdminVariantsData` → `getProductAdminVariantsService` → `getProductAdminVariantsAction` → `product-admin-variants-fetcher.tsx` (la grilla de variantes de la página de detalle, se carga aparte del detalle principal). Mismo tipo `AdminProductVariant`, mismos consumidores de `totalStock`/`inventory` que arriba.
- `getProductsData` → `getProductsService` → `getProductsAction` → **7+ callers**: `product-list-fetcher.tsx` (listado del panel, `product-card-row.tsx`/`product-card-default.tsx`), `use-pos-product-search.ts` (buscador del POS), `use-sale-event-product-search.ts` (buscador de campañas), `featured-products-section.tsx` (storefront, vía `mapProductsToStorefront`).
  - **Importante:** el storefront (`featured-products-section.tsx` → `mapProductToStorefront` → `mapping.ts`) **ya no lee `totalStock` ni `inventory` de este resultado**. Desde que se implementó M25, `mapProductToStorefront` devuelve `isOutOfStock: false` fijo y el estado real lo llena después `withSellableStock` con un dato aparte (`getStorefrontAvailabilityData`, filtrado por sucursales activas desde el vamos). Confirmado leyendo `features/storefront/utils/mapping.ts` completo: no hay ninguna referencia a `totalStock`, `inventory` ni `branchDeletedAt`. **Cambiar el filtro de `totalStock`/`inventory` en `getProductsData` no afecta al storefront.**
  - El buscador del POS (`use-pos-product-search.ts`) y el de campañas (`use-sale-event-product-search.ts`) consumen `ProductListItem` tal cual lo devuelve `getProductsAction`, pero ninguno de los dos lee `totalStock` para decidir nada de negocio (son buscadores de selección, no de venta); si lo muestran en pantalla, mostrarán el número correcto después del cambio, que es lo esperado.
- **Campo `branchDeletedAt`** (`SerializedProductVariant.inventory[].branchDeletedAt`, poblado en `get-products.data.ts:162`): hoy no lo lee ningún consumidor en código vivo (solo aparece declarado en `product.types.ts` y en un mock de `mapping.test.ts`, un test que ya corre bajo `vitest`/`vi.mock` y no bajo `bun`, ver nota del audit sobre esos tests). Quedó de un momento en que `mapping.ts` lo necesitaba; el refactor posterior de M25 lo dejó sin uso. **No se toca en este plan** (no es parte del hallazgo de M25 y sacarlo sería limpieza no pedida); solo se agrega el filtro de sucursal a la relación `inventory` en el query, que de paso hace que `branchDeletedAt` sea siempre `null` en la práctica (consistente, no roto).
- **Stock, pagos, notificaciones:** estas tres funciones son de solo lectura (ningún `update`/`create`/`delete`). El cambio no toca stock, pagos ni dispara notificaciones — es un filtro adicional en un `include` de lectura.
- **`get-product-for-edit.data.ts`** ya tiene el filtro correcto y no se toca; es la referencia de qué forma debe quedar el `where`.
- **Branch cerrada vuelta a abrir:** si una sucursal se "reabre" (poner `deletedAt` en `null` de nuevo — no hay UI para esto hoy, pero la columna lo permitiría a mano), su stock remanente volvería a contarse. Correcto y consistente con el resto del sistema (una sucursal activa siempre cuenta).

---

## Cambio

Mismo cambio, en los 3 archivos citados por la auditoría: agregar `where: { branch: { deletedAt: null } }` a la relación `inventory` que alimenta `totalStock`, igual que ya hace `get-product-for-edit.data.ts:25`.

### 1. `features/products/data/get-product-admin-detail.data.ts`

```ts
inventory: {
  where: { branch: { deletedAt: null } },
  include: {
    branch: {
      select: { name: true },
    },
  },
},
```

Con esto, `totalStock` (línea 79), `allBranches`/`branchCount` (líneas 96-97) y `lowStockVariantCount`/`outOfStockVariantCount` (líneas 102-113, derivados de `totalStock`/`inventory`) quedan correctos sin tocar su propio código — ya leen `v.inventory`, que ahora viene filtrado.

### 2. `features/products/data/get-product-admin-variants.data.ts`

Mismo cambio en el `include.inventory` (línea 23-29):

```ts
inventory: {
  where: { branch: { deletedAt: null } },
  include: {
    branch: {
      select: { name: true },
    },
  },
},
```

### 3. `features/products/data/get-products.data.ts`

Acá ya existe un filtro opcional por `branchId` (línea 86). Hay que combinar los dos sin pisar ninguno:

```ts
inventory: {
  where: {
    branch: { deletedAt: null },
    ...(filters.branchId ? { branchId: filters.branchId } : {}),
  },
  include: {
    branch: {
      // deletedAt se sigue seleccionando: no rompe branchDeletedAt para quien
      // lo lea en el futuro, aunque hoy siempre va a venir null.
      select: { name: true, deletedAt: true },
    },
  },
},
```

Hoy nadie llama a `getProductsData`/`getProductsAction` con `filters.branchId` (confirmado por grep: ningún caller pasa ese filtro), así que esto no cambia comportamiento observable hoy — solo deja la combinación bien escrita para cuando alguien lo use.

No se toca el comentario de la línea 89-91 más que para que siga siendo preciso (ahora `branch.deletedAt` sí filtra `inventory`/`totalStock`, ya no solo se "selecciona sin filtrar"); no hace falta borrarlo, solo ajustarlo si queda contradictorio.

### Si se confirma incluir el hallazgo relacionado (`get-variant-admin-detail.data.ts`)

Mismo cambio en el `include.inventory` (línea 46-53):

```ts
inventory: {
  where: { branch: { deletedAt: null } },
  include: {
    branch: {
      select: { name: true, isMain: true },
    },
  },
  orderBy: { branch: { isMain: "desc" } },
},
```

---

### Tests

Archivo nuevo: `__tests__/features/products/admin-stock-closed-branches.integration.test.ts`, contra la base real (seguir el armado de `product-stock-edit.integration.test.ts`: owner propio, `cleanup()` por tienda en `beforeAll`/`afterAll`, escrituras de test filtradas por tienda).

Casos (uno por función tocada, mismo producto/variante reusado si simplifica el setup):
1. `getProductAdminDetailData`: variante con stock en una sucursal activa (3) y una archivada (5) → `totalStock` del producto y de la variante da 3, no 8; `branchCount` cuenta solo la activa; la sucursal archivada no aparece en `variant.inventory`.
2. `getProductAdminVariantsData`: mismo caso → `totalStock` da 3.
3. `getProductsData`: mismo caso, sin `branchId` → `totalStock` da 3. Con `branchId` de la sucursal activa → sigue dando 3 (no se rompe el filtro existente). Con `branchId` de la sucursal archivada → da 0 (antes daría 5).
4. Caso de borde: stock únicamente en la sucursal archivada → `totalStock` da 0 en las tres funciones (antes daba 5); confirmar que no se confunde con "sin stock controlado" (`trackInventory=false`) en los consumidores que distinguen los dos casos (`product-card-row.tsx:510-513`, mirando `variant.inventory.length === 0` — con el filtro, una variante con stock solo en la archivada queda con `inventory: []`, igual que una sin ningún registro; **ver "Fuera de alcance"**, es un efecto aceptado, no un bug nuevo).

**Tests existentes que tienen que seguir pasando:**
- `__tests__/features/products/product-stock-edit.integration.test.ts` (no debería verse afectado — toca `update-full-product.data.ts`, no las 3 funciones de este plan, pero corre contra las mismas tablas).
- `edit-form-stock-mappers.test.ts` (usa `totalStock` de `get-product-for-edit.data.ts`, que no se toca; correr igual para confirmar que no hay interferencia de tipos).
- Si se toca `get-variant-admin-detail.data.ts`: `__tests__/features/product-expiry/stock-lot-gaps.integration.test.ts` (usa `getVariantAdminDetailData` directamente, línea 242).

---

## Documentación (al terminar)

- **`sales-full-audit-2026-10-28.md`:**
  - La nota "⏳ Hallazgo (de `sales-m25-storefront-availability.md`, verificado 2026-10-31)" dentro de M25 (línea ~916) pasa a "✅ Hecho (fecha): ..." con un resumen y el link a este archivo.
  - Sacar la fila M25 de la tabla "Qué queda: código" (línea ~102).
- **`sales-m25-storefront-availability.md`:** en "Fuera de este punto" (línea ~149), la línea sobre `totalStock` pasa a decir que se resolvió acá, con el link a este archivo.
- **`docs/inventory-availability.md`:** en el hallazgo 3, "Qué quedó fuera de alcance" (línea ~92), la nota sobre el bug de `totalStock` sin corregir pasa a decir que se resolvió acá, con el link.
- **`pos-manual-test-plan.md`:** nueva sección con prefijo `ST` (no usado en el archivo), por ejemplo:
  - **ST.1:** Producto con stock en dos sucursales, una activa (3 unidades) y una archivada (5 unidades) → en "Editar producto" ya se veía bien; en el detalle del producto del panel y en el listado, "Stock total" muestra 3, no 8.
  - **ST.2:** Mismo producto, en la ficha de una sola variante (si se incluyó `get-variant-admin-detail.data.ts`) → el total también da 3.
- **Este archivo:** cambiar el estado a "implementado (fecha)" al terminar, con cualquier diferencia respecto del plan en una sección "Lo que cambió al implementar".

---

## Fuera de alcance

- **No se toca `branchDeletedAt` ni `mapping.ts`:** ya no tiene consumidores en código vivo; sacarlo es limpieza no pedida por este punto.
- **No se decide si "reabrir" una sucursal archivada es una operación soportada** (no hay UI para eso hoy); el cambio es correcto en cualquier caso porque solo mira `deletedAt` en el momento de la consulta.
- **No se revisa de nuevo el stock que queda en `VariantInventory` de una sucursal ya cerrada** (si se movió, se descartó, o quedó en 0) — eso es el flujo de archivado de sucursal, ya auditado en `docs/branch-delete.md`, y no es parte de este hallazgo.
- ~~`get-variant-admin-detail.data.ts` queda fuera salvo que se confirme explícitamente~~ — el usuario lo confirmó (2026-11-04) y se incluyó en el mismo arreglo; ver "Hallazgo relacionado" y "Lo que cambió al implementar".

---

## Lo que cambió al implementar (2026-11-04)

- Se implementó tal cual el plan, en los 4 archivos (los 3 citados por la auditoría más `get-variant-admin-detail.data.ts`, confirmado por el usuario).
- `get-products.data.ts`: el `where` del `include.inventory` quedó `{ branch: { deletedAt: null }, ...(filters.branchId ? { branchId: filters.branchId } : {}) }`, igual que lo escrito en el plan. El comentario de la línea 89-91 se ajustó para no decir que `inventory`/`totalStock` quedan "sin cambiar" por este archivo (ahora sí cambian: dejan de contar sucursales cerradas); `branchDeletedAt` se sigue seleccionando y pasando igual, solo que en la práctica ya no puede venir en `true`.
- Test nuevo: `__tests__/features/products/admin-stock-closed-branches.integration.test.ts`, un `describe` por función (los 4 casos del plan más el de borde de "todo el stock en la cerrada"). Se sacó la variable `userId` de alcance de módulo (quedó local a `beforeAll`, donde se usa una sola vez para crear el dueño) porque no se necesitaba después — `eslint` la marcaba sin uso.
- Se corrieron también `product-stock-edit.integration.test.ts`, `edit-form-stock-mappers.test.ts` y `stock-lot-gaps.integration.test.ts` (este último usa `getVariantAdminDetailData` directamente): los 30 tests existentes siguen pasando sin cambios.
- `bunx tsc --noEmit`: ningún error nuevo en los 4 archivos tocados ni en el test nuevo; los errores reportados son los preexistentes de `showInStorefront` en fixtures de `__tests__/features/sales` y `__tests__/features/stores`, ya documentados como ajenos.
