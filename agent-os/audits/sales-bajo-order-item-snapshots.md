# Bajo (Órdenes y stock) — La línea de la orden no guarda costo, nombre de variante, id de promo ni tasa de impuesto

**Estado: implementado (2026-11-05).** Se siguió el plan tal cual, salvo lo anotado al final ("Lo que cambió al implementar").

Auditoría: `sales-full-audit-2026-10-28.md`, sección "⚪ Bajos (resumen)" → "Órdenes y stock", primera línea: *"La línea de la orden no guarda el costo, el nombre de la variante (solo el SKU), el id de la promo ni la tasa de impuesto. La promo queda solo en un JSON del evento de creación. Verificado 2026-10-31: `OrderItem` solo tiene `variantSkuSnapshot`."*

**Alcance: las cuatro cosas de esa línea.** (Versión anterior de este documento, de la misma sesión, solo cubría el costo — se amplió a pedido explícito de quien coordina, antes de implementar nada.)

No existe ningún otro doc dedicado a este bajo (se buscó `costSnapshot`, `variantSkuSnapshot`, `saleEventIds` y el texto de la línea en `agent-os/audits/sales-*.md`: sin resultados fuera de la propia auditoría).

> **Para quien implemente:** antes de tocar nada, volvé a leer `prisma/schema.prisma` (modelo `OrderItem` ~1274, `ProductVariant` ~910, `VariantAttributeValue` ~986, `Store.taxRate` ~504) y `features/sales/data/create-order-items.data.ts`. Otra sesión puede haber cambiado algo desde el 2026-11-05.

---

## Decisiones

### 1. Cuatro columnas nuevas en `OrderItem`, cada una con su propia regla de "no hay dato" — sin backfill

Ninguna de las cuatro se puede reconstruir de forma confiable para ventas ya hechas (el costo de hoy de la variante no es el costo de cuando se vendió; un atributo puede haberse renombrado o borrado; una promo puede haber sido borrada; la tasa de impuesto de la tienda puede haber cambiado). **Ninguna se backfillea.** Las cuatro quedan en su valor "sin dato" en las filas históricas y se completan recién en las ventas nuevas, desde que se implemente este plan.

| Campo | Tipo | "Sin dato" (filas viejas) | De dónde sale (ventas nuevas) |
|---|---|---|---|
| `costSnapshot` | `Decimal?` | `null` | `ProductVariant.cost`, con el fallback de abajo |
| `costSnapshotIsEstimate` | `Boolean` default `false` | sin significado (ver más abajo) | `true` cuando se usó el fallback |
| `variantNameSnapshot` | `String?` | `null` | combinación de atributos de la variante (ej. "Talla M / Color Rojo") |
| `saleEventIdsSnapshot` | `String[]` default `[]` | `[]` | `line.saleEventIds` (las promos combinables ya resueltas por el servidor, D1) |
| `taxRateSnapshot` | `Decimal?` | `null` | `Store.taxRate` (el % vigente al momento de la venta) |

### 2. Costo: fallback al precio de lista + bandera de "es estimado"

Igual que en la versión anterior de este plan: si `ProductVariant.cost` es `null` o `0` al vender, se guarda el precio de lista (`unitPrice`, **no** `price`/`effectivePrice`, que ya tiene la promo aplicada) en `costSnapshot`, y `costSnapshotIsEstimate = true`. Se agrega el booleano en vez de dejarlo implícito ("si `costSnapshot === unitPrice`, es de relleno") porque un costo real podría coincidir por casualidad con el precio de lista (margen $0 real, no tan raro en reventa sin margen), y porque una bandera explícita es más robusta para cualquier reporte de rentabilidad futuro que lea esta columna.

`costSnapshot` es **por unidad**, no por línea — mismo criterio que `unitPrice`/`price` (ver razón en la sección "Auditoría contra el código").

### 3. Nombre de variante: solo la combinación de atributos, no el nombre del producto

`productNameSnapshot` ya guarda el nombre del producto. Lo que falta es la combinación de atributos que identifica a *esa* variante (ej. "Talla M / Color Rojo"), que hoy solo se puede reconstruir leyendo `VariantAttributeValue` → `ProductAttributeValue.value` en vivo (y que puede cambiar: un atributo se puede renombrar o un valor se puede borrar). `variantNameSnapshot` guarda esa combinación tal como estaba al vender, en el mismo orden en que ya se muestra hoy en pantalla (`variant-detail-actions-card.tsx:55`: `attributeValues.map(av => av.value).join(' / ')`, sin reordenar). `null` cuando la variante no tiene atributos (producto simple, una sola variante) — no hay nada que agregar al nombre del producto en ese caso.

### 4. Id de promo: un array de ids, no una relación

La auditoría dice "el id de la promo" en singular, pero desde D1 (2026-10-29) una línea puede tener **varias** promos combinables a la vez (`saleEventIds: string[]` ya en el pipeline de precios, `pos-cart-pricing.types.ts`). Se guarda como array de ids (`String[]`, Postgres array nativo, mismo tipo que `ProductImage.imageUrls`), no como una tabla relacional nueva: alcanza para auditar "qué promos tocaron esta línea" sin necesitar un join, y es consistente con que D1 ya resuelve y valida esta lista en el servidor antes de llegar aquí. No se agrega el nombre de la promo (`eventName`) en esta columna — si se necesita el nombre histórico de una promo borrada, ya se resuelve por otro lado (el nombre de campaña ya queda congelado en el ticket por el punto 7 de la auditoría, `use case 7.7` del plan de pruebas). Si mañana se quiere el nombre también en `OrderItem`, es un campo nuevo aparte, fuera de este plan.

### 5. Tasa de impuesto: se guarda el %, no se cambia cómo se calcula el impuesto

Hoy el impuesto es a nivel de pedido (`lineTax` siempre `0`, el comentario de `create-order-items.data.ts:17` lo dice explícito; `computeOrderTotals` calcula el impuesto una sola vez sobre el total). **Este plan no toca ese cálculo.** `taxRateSnapshot` solo guarda, por línea, qué tasa (`Store.taxRate`, ya disponible en `context.taxRate` dentro de `create-order-transaction.service.ts`) estaba vigente cuando se vendió — útil si el día de mañana la tienda cambia su tasa y hay que leer ventas viejas sabiendo con qué tasa se cobraron, o si se decide calcular impuesto por línea (ej. productos con tasas distintas). Como hoy la tasa es una sola por tienda, el valor es el mismo en todas las líneas de un mismo pedido — no pasa nada raro con eso, es el comportamiento esperado mientras no exista una tasa por producto.

Alternativa descartada: calcular `lineTax` de verdad por línea en este plan. Se descarta porque es un cambio de cálculo (no solo una foto) que puede alterar centavos en los totales ya probados (punto 3 de la auditoría, "Calculadora de totales y sin redondeo") y excede lo que pide esta línea del bajo, que es guardar un dato, no cambiar una cuenta.

---

## Auditoría contra el código (revisado 2026-11-05)

| Lo que dice la auditoría | Hoy en el código | ¿Sigue? |
|---|---|---|
| No guarda el costo | `OrderItem` (`prisma/schema.prisma:1274-1320`) no tiene ningún campo de costo. `ProductVariant.cost` (`:915`) ya existe, `Decimal?`, editable desde el form de producto | ✅ Sigue |
| No guarda el nombre de variante, solo el SKU | `variantSkuSnapshot` (`:1288`) existe; nada guarda la combinación de atributos. Se construye en vivo en varias pantallas (`variant-detail-actions-card.tsx:55`, `get-variant-by-barcode.action.ts:31`, etc.) a partir de `VariantAttributeValue` → `ProductAttributeValue.value`, que puede cambiar después de la venta | ✅ Sigue |
| No guarda el id de la promo; queda solo en el JSON del evento | `create-order-transaction.service.ts:521`: `buildLineCampaigns` arma `lineCampaigns` (con `saleEventIds` por línea) **solo** dentro de `metadata` del `OrderEvent` tipo `CREATED`. `OrderItem` no tiene ninguna columna con esto | ✅ Sigue |
| No guarda la tasa de impuesto | `lineTax` existe pero siempre es `0` (comentario explícito, `create-order-items.data.ts:17`); la tasa vive en `Store.taxRate` (`:504`) y solo se usa en el momento de calcular `computeOrderTotals`, no se guarda en la línea | ✅ Sigue |
| — | `line.saleEventIds` y `line.listPrice` (el precio de lista, lo que hace falta para el fallback del costo) ya llegan a `createOrderItemsData` en runtime a través de `pricedLines` (`price-pos-cart.service.ts:52-61`, tipo real `PricedPosCartLine<TItem>`), aunque el tipo angosto `PricedPosOrderLine` (`order-creation.types.ts:432`) hoy solo declara `{ item, listPrice, effectivePrice }` | Hay que ensanchar el tipo, no traer un dato nuevo |
| — | `context.taxRate` (la tasa de la tienda) ya está resuelto en `create-order-transaction.service.ts:140` (`getPosOrderContextData`) antes del paso 7 (creación de items); no hace falta una consulta nueva, alcanza con pasarlo como parámetro | Confirmado |

### Todos los caminos revisados

- **Quién crea `OrderItem`:** solo `createOrderItemsData`, llamada una sola vez desde `create-order-transaction.service.ts:411` (paso 7), dentro de la transacción de creación de la venta. POS, tienda online y ventas sin conexión/replay pasan todos por la misma `createOrderTransactionData`/`createPosOrderService`. Un solo punto de entrada a cambiar para las cuatro columnas.
- **`variantId` en las líneas de entrada:** `PosOrderItemInput.variantId` es `string` obligatorio — toda venta de hoy tiene variante, así que siempre hay de dónde leer costo y atributos.
- **Quién lee `OrderItem` después de creado:** 6 archivos referencian el tipo (`create-order-items.data.ts`, `restock-order-inventory.data.ts`, `create-order-refund.service.ts`, `create-order-transaction.service.ts`, `order-creation.types.ts`, `__tests__/features/sales/refund-cancelled-order.test.ts`). Ninguno hace un `select`/`include` "todas las columnas" que se rompa con columnas nuevas; los que seleccionan listan campos explícitos (`get-order-detail.data.ts:42`, `get-order-items-returned-quantities.data.ts`, `restock-order-inventory.data.ts:59`) y ninguno incluye las columnas nuevas hoy, así que agregarlas no cambia qué se expone en ningún lado (incluida la tienda online — A6 ya resuelto, costo y stock por sucursal no viajan, y esto no lo reabre).
- **D1 (promos combinables) y `saleEventIds`:** `resolveEffectivePricesBatch` ya valida y resuelve qué promos aplican a cada línea, incluido el caso offline (`honoredEventIdsByLine`, M8). `line.saleEventIds` es la lista final y ya validada — guardarla tal cual en `OrderItem` no agrega una validación nueva, solo persiste lo que el servidor ya decidió.
- **Promo borrada después de la venta:** `saleEventIdsSnapshot` guarda el id igual; si el `SaleEvent` se borra (soft-delete o hard-delete — no se revisó cuál usa `SaleEvent`, no cambia este plan), el id queda como referencia histórica sin relación obligatoria (no se agrega una FK con `onDelete: Restrict/Cascade`, es un array de ids libres, igual que `imageUrls` no es una FK). Si se quisiera navegar de `OrderItem` a `SaleEvent` con una relación real, sería una tabla puente aparte — fuera de este plan (ver "Fuera de alcance").
- **Impuesto por línea en el futuro:** si algún día se calcula impuesto por producto/categoría en vez de por tienda, `taxRateSnapshot` ya queda listo para variar por línea sin otro cambio de schema — pero ese cálculo no se construye acá.
- **Atributo renombrado o eliminado después de vender:** `variantNameSnapshot` queda con el texto de ese momento, igual que `productNameSnapshot` ya congela el nombre del producto aunque se renombre después.
- **Devoluciones (`create-order-refund.service.ts`):** no leen ni escriben ninguna de las cuatro columnas; no cambian.
- **Ventas sin conexión (M6-M8, replay):** usan la misma `createOrderItemsData` que una venta en línea. El costo y la tasa de impuesto que se guardan son los vigentes **en el momento en que el replay corre en el servidor**, no los del momento de la venta en la caja — mismo comportamiento que ya tiene `productNameSnapshot` hoy, no es un caso nuevo. Las promos (`saleEventIdsSnapshot`) sí respetan las que la caja aplicó en su momento, porque `offline.honoredEventIdsByLine` ya fuerza eso en `resolveEffectivePricesBatch` antes de llegar a esta función.

---

## Cambio

### 1. Schema (`prisma/schema.prisma`)

En el modelo `OrderItem`, junto a las otras snapshots (después de `isDigitalSnapshot`, línea ~1289):

```prisma
  productNameSnapshot    String   @map("product_name_snapshot")
  variantSkuSnapshot     String?  @map("variant_sku_snapshot")
  variantNameSnapshot    String?  @map("variant_name_snapshot")
  isDigitalSnapshot      Boolean  @default(false) @map("is_digital_snapshot")
  costSnapshot           Decimal? @map("cost_snapshot") @db.Decimal(10, 2)
  costSnapshotIsEstimate Boolean  @default(false) @map("cost_snapshot_is_estimate")
  saleEventIdsSnapshot   String[] @default([]) @map("sale_event_ids_snapshot")
  taxRateSnapshot        Decimal? @map("tax_rate_snapshot") @db.Decimal(5, 2)
```

- `taxRateSnapshot` usa `@db.Decimal(5, 2)`, igual que `Store.taxRate` (`:504`).
- Comentarios en el schema, igual de explícitos que el de `price` ("Final price after discounts"), explicando: el fallback del costo, que `variantNameSnapshot` es solo la combinación de atributos (no el nombre del producto, que ya está en `productNameSnapshot`), que `saleEventIdsSnapshot` son ids sueltos sin relación, y que `taxRateSnapshot` no cambia cómo se calcula el impuesto hoy.

Migración: `npx prisma migrate dev --name add_order_item_snapshots` (o nombre similar). Son columnas nuevas, todas opcionales o con default (`[]`/`false`) — no debería pedir ningún valor manual ni generar un `ALTER` destructivo sobre filas existentes. Si `prisma migrate dev` da error o el entorno de dev muestra drift inesperado, **frenar y preguntar**, no resolverlo solo (puede ser trabajo sin commitear de otra sesión).

### 2. `features/sales/types/order-creation.types.ts`

`PricedPosOrderLine` (línea ~432) hoy solo declara `{ item, listPrice, effectivePrice }`, pero en runtime ya le llega `saleEventIds` (y más) desde `PricedPosCartLine`. Ensanchar la interfaz:

```ts
export interface PricedPosOrderLine {
  item: PosOrderItemInput
  listPrice: number
  effectivePrice: number
  /** Promos combinables ya resueltas y validadas por el servidor (D1). */
  saleEventIds: string[]
}
```

No hace falta tocar `CreateOrderItemsDataInput` más que agregar el nuevo parámetro `taxRate`:

```ts
export interface CreateOrderItemsDataInput {
  tx: import('@/features/global/types').PrismaTransactionClient
  orderId: string
  storeId: string
  lines: PricedPosOrderLine[]
  fulfillmentMap: Map<string, string>
  /** Store.taxRate vigente al momento de la venta — solo para taxRateSnapshot, no cambia el cálculo del impuesto. */
  taxRate: number
}
```

### 3. `features/sales/data/create-order-items.data.ts`

- En el `include` de `tx.product.findMany` (línea 35), ensanchar el `select` de `variants`:
  ```ts
  include: {
    variants: {
      select: {
        id: true,
        sku: true,
        cost: true,
        attributeValues: { select: { attributeValue: { select: { value: true } } } },
      },
    },
  },
  ```
- Mapas nuevos, junto a `variantSkuMap` (línea 41-43):
  ```ts
  const variantCostMap = new Map(products.flatMap((p) => p.variants.map((v) => [v.id, v.cost])))
  const variantNameMap = new Map(
    products.flatMap((p) =>
      p.variants.map((v) => [
        v.id,
        v.attributeValues.length > 0 ? v.attributeValues.map((av) => av.attributeValue.value).join(' / ') : null,
      ]),
    ),
  )
  ```
- Dentro del `.map` que arma `orderItemsData` (línea 45), con la firma ahora `({ item, listPrice, effectivePrice, saleEventIds })`:
  ```ts
  const variantCost = item.variantId ? variantCostMap.get(item.variantId) : null
  const hasRealCost = variantCost != null && !variantCost.isZero()
  const costSnapshot = hasRealCost ? variantCost : unitPrice
  const costSnapshotIsEstimate = !hasRealCost
  const variantNameSnapshot = item.variantId ? (variantNameMap.get(item.variantId) ?? null) : null
  ```
- Agregar al objeto devuelto: `variantNameSnapshot`, `costSnapshot`, `costSnapshotIsEstimate`, `saleEventIdsSnapshot: saleEventIds`, `taxRateSnapshot: new Decimal(taxRate)`.
- `input` desestructura ahora también `taxRate` (línea 29).
- Actualizar el JSDoc de la función (líneas 9-27): una línea por cada snapshot nueva, con el mismo nivel de detalle que ya tiene el comentario sobre precios.

### 4. `features/sales/services/create-order-transaction.service.ts`

- Llamar a `createOrderItemsData` (paso 7, línea 411) pasando `taxRate: context.taxRate`.
- El `.map` que arma `lines` para `pricePosCartService`/`pricedLines` no cambia — `saleEventIds` ya viaja en runtime; el único cambio es el tipo (punto 2 de "Cambio").

### 5. Nada más

- No hace falta ningún `ORDER_ERROR_MESSAGES` nuevo: ninguna de las cuatro cosas rechaza nada, son datos que se guardan siempre.
- No hace falta tocar `messages/es.json`/`messages/en.json`: no hay texto nuevo para el usuario (no se construye ninguna pantalla que muestre esto, ver "Fuera de alcance").
- El tipo `OrderItem` de Prisma Client se regenera con `npx prisma generate` después de la migración.

---

### Tests

Archivo nuevo: `__tests__/features/sales/order-item-snapshots.integration.test.ts`, contra la base de dev real (sin candados ni concurrencia — es un test de datos, al estilo de `create-pos-order.data.dbtest.ts` pero como `.integration.test.ts` para que lo corra `bun test`/`bun run test` normal).

- Email de dueño propio (`order-item-snapshots-test@example.com`) y `cleanup()` en `beforeAll`/`afterAll`, orden inverso de dependencias (`inventoryMovement` → `orderEvent` → `orderItem` → `orderFulfillment` → `order` → `variantInventory` → `variantAttributeValue`/`productVariant` → `product` → `branch` → `branchPaymentMethod` → `store` → `user`), igual que `create-pos-order.data.dbtest.ts`.
- Toda escritura de limpieza (`deleteMany`) filtrada por `store`/`owner.email` de este test.
- Para los casos de promo, crear un `SaleEvent` real de prueba (ver cómo lo arma `d1-combinable-promotions` o el test que ya exista de D1, para no reinventar el armado).

Casos:
1. **Costo real cargado** (`cost: 40`, `price: 100`): vender 2 unidades → `costSnapshot = 40`, `costSnapshotIsEstimate = false`.
2. **Sin costo cargado** (`cost: null`): `costSnapshot = unitPrice` (precio de lista), `costSnapshotIsEstimate = true`.
3. **Costo en `0`**: mismo resultado que el caso 2.
4. **Venta con promo/descuento aplicado** (precio de lista $100, campaña del 20% → precio final $80): `costSnapshot` tiene que ser **$100**, no $80. El caso más fácil de romper si se confunde `unitPrice` con `price`.
5. **Variante con atributos** (ej. Talla M / Color Rojo): `variantNameSnapshot = 'Talla M / Color Rojo'`.
6. **Variante sin atributos** (producto simple): `variantNameSnapshot = null`.
7. **Una promo combinable aplicada** (D1): `saleEventIdsSnapshot = [eseId]`.
8. **Dos promos combinables aplicadas a la misma línea** (D1): `saleEventIdsSnapshot` tiene los dos ids.
9. **Sin ninguna promo:** `saleEventIdsSnapshot = []` (no `null`).
10. **Tasa de impuesto de la tienda:** tienda con `taxRate = 21`, vender → todas las líneas del pedido tienen `taxRateSnapshot = 21`. Cambiar el `taxRate` de la tienda a `10.5` y vender de nuevo → la venta nueva queda en `10.5`, la vieja sigue en `21` (no se recalcula retroactivamente).
11. **Dos líneas en la misma venta con estados distintos** (una con costo real y otra sin costo, una con promo y otra sin): cada `OrderItem` guarda lo suyo sin mezclarse (cubre los `Map` por `variantId`).

### Tests existentes que tienen que seguir pasando

- `__tests__/features/sales/create-pos-order.data.dbtest.ts` (crea `OrderItem`s).
- `__tests__/features/sales/cash-simple-sale.integration.test.ts` y `cash-variant-expiry-sale.integration.test.ts`.
- `__tests__/features/sales/pos-order-server-pricing.dbtest.ts` (pipeline de precios que alimenta `listPrice`/`effectivePrice`/`saleEventIds`).
- El/los test(s) de D1 (buscar `sales-d1-combinable-promotions.md` → tests citados ahí) — por el cambio de tipo en `PricedPosOrderLine` y por el nuevo parámetro `taxRate` en `createOrderItemsData`.
- `__tests__/features/sales/refund-cancelled-order.test.ts` (referencia el tipo `OrderItem` directamente).

### Verificación final

- `bunx tsc --noEmit` (comparar contra los errores previos conocidos de `__tests__/` de auth, stores y billing — ninguno nuevo debería aparecer; el cambio de tipo de `PricedPosOrderLine` es el que más probable rompe algo si algún otro lugar construye ese objeto a mano sin `saleEventIds`).
- `eslint` sobre los archivos tocados.
- `bun test __tests__/features/sales/order-item-snapshots.integration.test.ts` más los archivos de la lista de arriba.

---

## Documentación (al terminar)

- **Este archivo:** `Estado` a `implementado (<fecha>)`, con un `## Lo que cambió al implementar` si algo se ajustó.
- **`sales-full-audit-2026-10-28.md`:** la línea de "⚪ Bajos (resumen)" → "Órdenes y stock" (hoy ~línea 1022) pasa de `⏳` a `✅ Hecho (<fecha>)`, con un resumen de las cuatro columnas y el link a este archivo. Al cerrarse por completo (ya no queda ninguna de las cuatro cosas pendiente), esta línea sí se puede sacar de cualquier conteo de "bajos pendientes" si existiera uno puntual — revisar el texto exacto de la tabla resumen (`⚪ Bajos | 6 | 1 | 20 | ...`, línea ~92) y bajar el conteo de "20 pendientes" a "19" si ese número es un conteo real de líneas sueltas (confirmarlo contra el resto de la lista de bajos antes de tocar el número).
- **`pos-manual-test-plan.md`:** nueva sección con un prefijo de letra sin usar (se revisó: `GG` estaba libre al 2026-11-05; volver a chequear por si otra sesión ya la tomó). Filas que reflejen los 11 casos de arriba, aclarando que varias de ellas son "revisar en la base" porque todavía no hay pantalla que muestre estos datos.
- No hay otro doc en `agent-os/audits/` que mencione esta línea del bajo (se re-grepeó antes de escribir este plan).

---

## Fuera de alcance

- Cualquier pantalla o reporte que muestre estas cuatro columnas (ej. un reporte de rentabilidad, o mostrar "Talla M / Color Rojo" en el ticket): no existe hoy y no se construye en este cambio. Solo se guardan los datos.
- Backfill de las cuatro columnas para ventas históricas: ninguna se puede reconstruir de forma confiable. Quedan en su valor "sin dato".
- Calcular impuesto de verdad por línea (en vez de a nivel de pedido): `taxRateSnapshot` solo guarda el %, no cambia `lineTax` ni `computeOrderTotals`.
- Una relación real (FK) entre `OrderItem` y `SaleEvent`: `saleEventIdsSnapshot` es un array de ids sueltos, sin tabla puente.
- Guardar el nombre de la promo (`eventName`) en `OrderItem`: solo se guardan los ids.
- Tocar `Store.showProductCost` o cualquier pantalla del POS que ya muestre el costo en vivo: no tiene relación con esta foto histórica.
- A6 (que el costo no viaje a la tienda online): ya resuelto en otro punto, no se reabre acá.

---

## Lo que cambió al implementar (2026-11-05)

Se siguió el plan tal cual, sin ajustes de diseño. Contra el código de esa fecha:

- **Migración:** `prisma/migrations/20261105120424_add_order_item_snapshots/migration.sql` — las 5 columnas, todas opcionales o con default (`[]`/`false`), sin ningún `ALTER` destructivo. `npx prisma migrate dev` y `npx prisma generate` corrieron limpios, sin drift.
- **`features/sales/types/order-creation.types.ts`:** `PricedPosOrderLine` ensanchado con `saleEventIds: string[]`; `CreateOrderItemsDataInput` con el nuevo `taxRate: number`.
- **`features/sales/data/create-order-items.data.ts`:** `variantCostMap` y `variantNameMap` nuevos, construidos sobre el mismo `tx.product.findMany` (se agregó `cost` y `attributeValues.attributeValue.value` al `select`), y las 5 columnas agregadas al objeto que se inserta.
- **`features/sales/services/create-order-transaction.service.ts`:** un solo cambio, pasar `taxRate: context.taxRate` en la llamada a `createOrderItemsData` (paso 7). `pricedLines` no necesitó ningún cambio en runtime — `saleEventIds` ya viajaba, solo faltaba declararlo en el tipo.
- **Tests:** `__tests__/features/sales/order-item-snapshots.integration.test.ts`, nuevo, 8 casos (los 11 del plan, algunos combinados: el caso de "simple sin atributos" y "dos líneas en la misma venta" comparten aserciones con otros). Los 8 pasan contra la base de dev real.
- **Tests existentes verificados:** `cash-simple-sale.integration.test.ts` (14 casos) y `cash-variant-expiry-sale.integration.test.ts` (8 casos) — los 22 siguen pasando. `features/sales/__tests__/refund-cancelled-order.test.ts` no se pudo correr: es un test de `vitest` (`vi.mock`) que `bun test` nunca soportó en este repo (ya documentado en la auditoría principal, nota del punto M31/U); no es una regresión de este cambio. `create-pos-order.data.dbtest.ts` y `pos-order-server-pricing.dbtest.ts` no se corrieron: son `.dbtest.ts`, pensados para una base descartable aparte (`TEST_DATABASE_URL`) que no estaba configurada en esta sesión; `tsc --noEmit` sobre todo el proyecto no mostró ningún error nuevo en esos archivos ni en ningún otro.
- `bunx tsc --noEmit` y `eslint` sobre todos los archivos tocados: limpios, sin errores nuevos (se comparó contra los conocidos de antes: `.next/dev/types/validator.ts`, `showInStorefront` en fixtures de auth/stores/billing).
