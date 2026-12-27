# Card resumen de las páginas de detalle: plan de implementación

> **Para quien lo ejecute:** usar `superpowers:subagent-driven-development` (recomendado) o `superpowers:executing-plans`. Los pasos usan casillas `- [ ]`.

**Objetivo:** sumar una card resumen de ancho completo (`DetailSummaryCard`) arriba de las páginas de detalle de orden, sucursal, variante y producto.

**Arquitectura:** un componente global sobre `IndustrialCard` (tira real) con piezas `DetailFigure` y `DetailMetaList`; `DetailPageLayout` suma `topSection`; cada entidad arma las props con una función pura probada y las muestra desde un fetcher propio dentro de `Suspense`. Las cards actuales no se tocan.

**Stack:** Next.js 16 (App Router, componentes de servidor), TypeScript estricto, next-intl, `bun run test` con Testing Library.

**Spec:** `agent-os/specs/2026-11-28-detail-summary-card/spec.md` (las referencias "§N" son de ese archivo). Leer también `agent-os/refactor-log.md` (catálogo de componentes) y `node_modules/next/dist/docs/` si algo de Next no coincide con lo que se espera.

## Reglas que valen para todas las tareas

- Imports siempre con `@/`; un componente por archivo, nombres en kebab-case; tipos en `features/*/types/`, constantes en `features/*/constants/`; barril `index.ts` para el componente global.
- Textos en `messages/es.json` **y** `messages/en.json` en la misma tarea (el test `messages-parity` falla si falta uno). Reusar textos existentes antes de crear uno.
- Nada de CSS a mano fuera de `detail-summary-card/` y, ahí, solo disposición (flex, grid, gap). Se usan `Badge`, `Title`, `Text`, `Typography`, `CopyButton`, `Skeleton` globales con sus props. Nada de `<button>`, badges ni filas armados a mano.
- Correr los tests con `bun run test <fragmento>`, nunca `bun test` suelto ni `*.dbtest.ts`. No mockear `next-intl`: usar `@/__tests__/helpers/render-with-intl`.
- **El árbol de trabajo ya tiene cambios sin commitear que no son de este plan** (`details-item.tsx`, `details-card.types.ts`, `product-expiry-toggle.tsx`, `stock-pencil-layout.tsx`, `variant-details-card.tsx`, `stock-pencil-layout.types.ts`). Cada commit usa `git add` con las rutas de la tarea, nunca `git add -A` ni `.`.
- Prisma queda en 7.2.0: no se actualiza nada (`AGENTS.md`).
- Las cards actuales (`*-details-card.tsx`) no se modifican.

## Foco de revisión (casos que el spec implica pero nadie nombra)

Cada línea tiene su test en la tarea que es dueña del código.

1. **Variante sin atributos** (producto simple de una sola variante): título = nombre del producto, sin acento ni subtítulo (tarea 6).
2. **Precio 0 o costo mayor que el precio**: no se divide por cero; con precio 0 no hay margen; un margen negativo se muestra con su signo (tarea 6).
3. **Variante o producto con stock ilimitado**: "Ilimitado", sin badge de stock ni "con stock bajo / sin stock" (tareas 6 y 7).
4. **Nombres largos y muchas combinaciones** (más de 60 caracteres, 6 atributos): el título se parte en varias líneas y no desborda; en 375 px nada se corta (tarea 2 y QA de la tarea 8).
5. **Orden sin sucursal, con moneda distinta de ARS o sin `placedAt`**: no muestra la sucursal, usa la moneda de la orden y cae en `createdAt` (tarea 4).

---

## Tarea 1: tipos y utilidades puras

**Archivos**
- Crear: `features/global/types/detail-summary-card.types.ts`
- Crear: `features/global/utils/format-summary-date.ts`
- Crear: `features/global/utils/split-currency-decimals.ts`
- Test: `__tests__/features/global/detail-summary-card/summary-utils.test.ts`

**Interfaces**
- Produce (tipos, en `detail-summary-card.types.ts`):
  - `DetailSummaryBadge = { label: string; variant: BadgeProps['variant']; tooltip?: string }`
  - `DetailFigureProps = { label: string; value: ReactNode; suffix?: ReactNode; caption?: ReactNode }`
  - `DetailMetaItem = { icon: ReactNode; value: ReactNode; label?: ReactNode; hidden?: boolean }`
  - `DetailMetaListProps = { items: Array<DetailMetaItem | null | undefined | false> }`
  - `DetailSummaryCardProps = { tag: ReactNode; rev?: ReactNode; title: string; titleAccent?: string; subtitle?: ReactNode; chip?: string; badges?: DetailSummaryBadge[]; figures?: DetailFigureProps[]; meta?: Array<DetailMetaItem | null | undefined | false>; className?: string }`
- Produce: `formatSummaryDate(date: Date | string): string` y `splitCurrencyDecimals(formatted: string): { main: string; decimals: string }`.

- [ ] **Paso 1: test que falla.** `summary-utils.test.ts`: `formatSummaryDate('2026-11-26T09:08:00Z')` → `'26.11.26'` (probar con una fecha sin zona horaria dudosa, mediodía UTC); `formatSummaryDate(new Date(2026, 8, 12))` → `'12.09.26'`; `splitCurrencyDecimals('$ 4.100,00')` → `{ main: '$ 4.100', decimals: ',00' }`; `splitCurrencyDecimals('$ 4.100')` → `{ main: '$ 4.100', decimals: '' }`; `splitCurrencyDecimals('US$ 1.250,50')` → `{ main: 'US$ 1.250', decimals: ',50' }`.
- [ ] **Paso 2: correr y ver que falla.** `bun run test summary-utils` → FALLA por módulo inexistente.
- [ ] **Paso 3: implementar** los dos archivos y los tipos. `formatSummaryDate` arma `dd.MM.yy` con la fecha local del proceso (sin `Intl`). `splitCurrencyDecimals` corta en la última coma que tenga exactamente 1 o 2 dígitos hasta el final.
- [ ] **Paso 4: correr** `bun run test summary-utils` → PASA.
- [ ] **Paso 5: commit.** `git add features/global/types/detail-summary-card.types.ts features/global/utils/format-summary-date.ts features/global/utils/split-currency-decimals.ts __tests__/features/global/detail-summary-card/summary-utils.test.ts` y mensaje `feat: tipos y utilidades de la card resumen de detalle`.

---

## Tarea 2: componentes globales de la card

**Archivos**
- Crear: `features/global/components/detail-summary-card/detail-summary-card.tsx`, `detail-figure.tsx`, `detail-meta-list.tsx`, `detail-summary-card-skeleton.tsx`, `index.ts`
- Test: `__tests__/features/global/detail-summary-card/detail-summary-card.test.tsx`

**Interfaces**
- Consume: los tipos de la tarea 1; `IndustrialCard` (`tone="raised"`, `grainy`, `tag`, `rev`), `Badge`, `Title`, `Text`, `Typography`, `Skeleton`.
- Produce (exportados por el barril): `DetailSummaryCard(props: DetailSummaryCardProps)`, `DetailFigure(props: DetailFigureProps)`, `DetailMetaList(props: DetailMetaListProps)`, `DetailSummaryCardSkeleton()`. Todos síncronos y sin `"use client"`.

- [ ] **Paso 1: tests que fallan** (`renderWithIntl`, sin mocks). Casos y aserciones:
  - `muestra título, acento, subtítulo y chip`: con `title="Orden"`, `titleAccent="#14"`, `subtitle="Ana"`, `chip="Cliente"`, el texto "Orden" y "#14" están, y "Cliente" también.
  - `no dibuja acento ni chip cuando no se pasan`: no aparece ningún elemento extra (comparar con `queryByText`).
  - `dibuja un Badge por cada badge`: 3 badges → 3 textos.
  - `la tira muestra tag y rev`.
  - `DetailMetaList descarta ítems hidden, null, undefined y false` y `no dibuja nada si no queda ninguno` (el contenedor no existe, `container` sin la lista).
  - `DetailFigure muestra etiqueta, valor, sufijo y leyenda; omite sufijo y leyenda si no se pasan`.
  - `un título de 120 caracteres sin espacios no rompe el render` (solo que renderiza; el control visual va en la QA).
- [ ] **Paso 2: correr** `bun run test detail-summary-card` → FALLA.
- [ ] **Paso 3: implementar** los 4 componentes. Disposición: dos zonas (izquierda: título, subtítulo, meta; derecha: badges y cifras) en un contenedor que se apila en celular y se reparte en `sm` o más. Título con `Title`, etiquetas de cifra con `Typography variant="eyebrow"`, valor con `Text mono tabular`, sufijo con `Text tone="muted"`, chip con `Badge variant="outline"`. `DetailMetaList` usa el ícono recibido a la izquierda de cada valor.
- [ ] **Paso 4: correr** `bun run test detail-summary-card` → PASA.
- [ ] **Paso 5: commit.** `git add features/global/components/detail-summary-card __tests__/features/global/detail-summary-card/detail-summary-card.test.tsx` y `feat: DetailSummaryCard, DetailFigure y DetailMetaList`.

---

## Tarea 3: `topSection` en `DetailPageLayout`

**Archivos**
- Modificar: `features/global/components/detail-page-layout/detail-page-layout.tsx`, `features/global/types/detail-page-layout.types.ts`
- Test: `__tests__/features/global/detail-page-layout.test.tsx`

**Interfaces:** `DetailPageLayoutProps` suma `topSection?: ReactNode` (ancho completo, arriba del grid de dos columnas).

- [ ] **Paso 1: test que falla.** `renderiza topSection antes de las dos columnas` (orden en el DOM: top, izquierda, derecha, abajo); `sin topSection el resultado es el mismo de antes` (no aparece ningún contenedor extra).
- [ ] **Paso 2: correr** `bun run test detail-page-layout` → FALLA.
- [ ] **Paso 3: implementar:** renderizar `{topSection}` como primer hijo del contenedor `flex flex-col gap-5`, sin envoltorio.
- [ ] **Paso 4: correr** → PASA. Correr también `bun run test order-detail` por si algún test usa el layout.
- [ ] **Paso 5: commit.** `feat: topSection de ancho completo en DetailPageLayout`.

---

## Tarea 4: orden

**Archivos**
- Crear: `features/sales/utils/build-order-summary.ts`, `features/sales/components/order-detail/order-summary-fetcher.tsx`
- Modificar: `features/sales/components/order-detail/order-detail-content.tsx` (`topSection`), `features/sales/constants/` (claves de textos nuevas, siguiendo el archivo de constantes de la feature), `messages/es.json`, `messages/en.json`, `features/sales/components/order-detail/order-detail-skeleton.tsx` (suma `DetailSummaryCardSkeleton` arriba)
- Test: `__tests__/features/sales/build-order-summary.test.ts`

**Interfaces**
- Consume: `DetailSummaryCardProps` (tarea 1), `lifecycleBadgeVariant`, `paymentBadgeVariant`, `formatCurrency`, `splitCurrencyDecimals`, `formatSummaryDate`, `getOrderDetailAction`, `getOrderReservationDeadlineData`.
- Produce: `buildOrderSummary(order: Order, hasActiveReservation: boolean, t: (key: string, values?: Record<string, string | number>) => string): DetailSummaryCardProps` (`Order` es el tipo de `OrderDetailsCardProps.order`).
- Produce: `OrderSummaryFetcher({ orderId, storeId }: OrderDetailInfoFetcherProps)`: componente de servidor asíncrono, `notFoundOrThrow` si no hay orden.

- [ ] **Paso 1: tests que fallan** (`t` de prueba que devuelve la clave). Aserciones sobre el resultado: `tag` "Registro de venta"; `title` "Orden" y `titleAccent` `#14` para `saleNumber 14`; `chip` "Cliente"; con `customerName: null` el subtítulo usa la clave `cardRow.unknownCustomer`; badges = estado de la orden + estado de pago, y un tercero "Reserva activa" solo con `hasActiveReservation: true`; `rev` = `formatSummaryDate(placedAt)`; **sin `placedAt` cae en `createdAt`**; meta con sucursal solo si `branch` existe (**orden sin sucursal → sin ítem de sucursal**); meta de líneas = "3 productos · 7 u." para 3 líneas con cantidades 2, 2 y 3; cifra "Total de orden" con `value` `$ 4.100` y `suffix` `,00`; **con `currency: 'USD'` el valor usa el símbolo de USD**.
- [ ] **Paso 2: correr** `bun run test build-order-summary` → FALLA.
- [ ] **Paso 3: implementar** `buildOrderSummary` (pura) y `OrderSummaryFetcher` (consulta la orden y la reserva con `Promise.all`, y llama a `buildOrderSummary`); agregar los textos (es y en) y las constantes. Si `getOrderReservationDeadlineData` no está envuelta en `React.cache`, envolverla en su archivo de datos sin cambiar su firma.
- [ ] **Paso 4: conectar:** en `order-detail-content.tsx`, `topSection={<Suspense fallback={<DetailSummaryCardSkeleton />}><OrderSummaryFetcher .../></Suspense>}`; en `order-detail-skeleton.tsx`, el esqueleto arriba.
- [ ] **Paso 5: correr** `bun run test build-order-summary`, `bun run test messages-parity`, `bun run test order-detail` → PASAN. `bunx tsc --noEmit` sin errores nuevos.
- [ ] **Paso 6: commit** de los archivos de la tarea: `feat: card resumen en el detalle de la orden`.

---

## Tarea 5: sucursal

**Archivos**
- Crear: `features/stores/utils/build-branch-summary.ts`, `features/stores/components/branch-summary-fetcher.tsx`
- Modificar: `app/[locale]/(private)/stores/[subdomain]/operations/branches/[branchId]/page.tsx` (pasar `storeName={branch.store.name}`), `features/stores/types/branch-detail.types.ts` (`BranchDetailContentProps.storeName: string`, `BranchSummaryFetcherProps`), `features/stores/components/branch-detail-content.tsx` (`topSection`), `features/stores/components/branch-detail-skeleton.tsx`, textos y constantes, `getBranchStockSummaryService` y `getBranchPaymentMethodsData` (envolver en `React.cache` si no lo están)
- Test: `__tests__/features/stores/build-branch-summary.test.ts`

**Interfaces**
- Produce: `buildBranchSummary(input: { branch: SerializedBranch; storeName: string; stockSummary: BranchStockSummaryData; paymentMethodCount: number }, t: (key: string, values?: Record<string, string | number>) => string): DetailSummaryCardProps`
- Produce: `BranchSummaryFetcher({ branch, storeName }: { branch: SerializedBranch; storeName: string })`.

- [ ] **Paso 1: tests que fallan.** Sucursal abierta y principal: badges "Abierta ahora" (`success`) y "Principal"; cerrada: "Cerrada ahora" (`muted`); **archivada: solo "Archivada" (`outline`) y sin cifra de stock**; `rev` contiene el nombre de la tienda; sin dirección el subtítulo usa la clave `noAddress`; meta **sin teléfono, sin email, sin canales y con 0 medios de pago → esos ítems no existen** (el resultado no los incluye); con todos los datos, meta = horario de hoy, canales "Retiro · Envío", teléfono, email, "4 medios de pago"; cifra de stock con `value` `1.240`, `suffix` `u.` y `caption` "86 productos · 4 bajo · 1 sin stock".
- [ ] **Paso 2: correr** `bun run test build-branch-summary` → FALLA.
- [ ] **Paso 3: implementar** el constructor puro (usa `parseOpeningHours`, `getTodaySchedule`, `isOpenNow`, `branchOpenBadgeVariant`), el fetcher (consulta stock y medios de pago con `Promise.all`) y los textos. Pasar `storeName` desde la página hasta el contenido.
- [ ] **Paso 4: conectar** como `topSection` en `BranchDetailContent` con su `Suspense` y esqueleto; el banner de sucursal archivada actual no se toca.
- [ ] **Paso 5: correr** `bun run test build-branch-summary`, `bun run test messages-parity`, `bun run test branch` → PASAN; `bunx tsc --noEmit` sin errores nuevos.
- [ ] **Paso 6: commit:** `feat: card resumen en el detalle de la sucursal`.

---

## Tarea 6: variante

**Archivos**
- Crear: `features/products/utils/build-variant-summary.ts`, `features/products/components/admin-detail/variant-summary-fetcher.tsx`
- Modificar: `features/products/components/admin-detail/variant-admin-detail-layout.tsx` (`topSection`), `features/products/components/admin-detail/skeletons/variant-admin-detail-skeleton.tsx`, constantes y textos de productos
- Test: `__tests__/features/products/build-variant-summary.test.ts`

**Interfaces**
- Consume: `AdminVariantDetail`, `getInventoryStatus`, `productStatusBadgeVariant`, `CopyButton`.
- Produce: `buildVariantSummary(variant: AdminVariantDetail, t: (key: string, values?: Record<string, string | number>) => string): DetailSummaryCardProps`
- Produce: `VariantSummaryFetcher({ variantId, subdomain }: { variantId: string; subdomain: string })`.

- [ ] **Paso 1: tests que fallan.**
  - Título: 2 atributos (Rojo, M) → `title` nombre del producto, `titleAccent` "Rojo / M", sin subtítulo; 3 atributos (Rojo, M, Algodón) → `title` "Rojo / M / Algodón" **sin acento** y `subtitle` el nombre del producto; **sin atributos → `title` nombre del producto, sin acento ni subtítulo**; 6 atributos no lanza ni corta.
  - `rev` contiene el SKU.
  - Costo: `cost: null` → sin cifra de costo; `price 12000` y `cost 7800` → "margen 35%"; **`price: 0` → cifra de costo sin leyenda de margen (sin división por cero)**; **`cost` mayor que `price` → leyenda con margen negativo ("margen -20%")**.
  - Stock: contado con total 0 → badge "Sin stock" (`danger`); una sucursal en nivel bajo → "Stock bajo" (`warning`); todo normal → sin badge de stock; **no contado (`isStockTracked: false`) → cifra "Ilimitado", sin badge de stock, sin ítems "con stock bajo / sin stock" en meta**.
  - Meta: "3 sucursales", "1 con stock bajo" y "0 sin stock" no aparece (se omite en 0).
- [ ] **Paso 2: correr** `bun run test build-variant-summary` → FALLA.
- [ ] **Paso 3: implementar** constructor y fetcher (`getVariantAdminDetailAction`, ya cacheada) y los textos.
- [ ] **Paso 4: conectar** como `topSection` en `VariantAdminDetailLayout`, con `Suspense` y esqueleto, y en el esqueleto de la página.
- [ ] **Paso 5: correr** `bun run test build-variant-summary`, `bun run test messages-parity`, `bun run test variant` → PASAN; `bunx tsc --noEmit` sin errores nuevos.
- [ ] **Paso 6: commit:** `feat: card resumen en el detalle de la variante`.

---

## Tarea 7: producto y paso a `DetailPageLayout`

**Archivos**
- Crear: `features/products/utils/build-product-summary.ts`, `features/products/components/admin-detail/product-summary-fetcher.tsx`
- Modificar: `features/products/components/admin-detail/product-admin-detail-content.tsx` (usar `DetailPageLayout`: izquierda = `ProductAdminInfoFetcher`, derecha = `ProductAdminImagesFetcher`, abajo = `ProductAdminDetailTabs`, arriba = la card nueva), `features/products/components/admin-detail/skeletons/product-admin-detail-skeleton.tsx`, constantes y textos
- Test: `__tests__/features/products/build-product-summary.test.ts`

**Interfaces**
- Produce: `buildProductSummary(product: AdminProductDetail, t: (key: string, values?: Record<string, string | number>) => string): DetailSummaryCardProps`
- Produce: `ProductSummaryFetcher({ productId, subdomain }: ProductAdminInfoFetcherProps)`.

- [ ] **Paso 1: tests que fallan.** Rev `Alta` + `formatSummaryDate(createdAt)`; `chip` "Físico" o "Digital" según `isDigital`; subtítulo = descripción, y sin descripción no hay subtítulo; badges: estado, "Destacado" solo con `isFeatured`, "Nuevo" solo con `isNew`, "Vencimientos" (`warning`) solo con `tracksExpiry`; meta: **sin marca → sin ítem de marca**, con una sola variante → sin "N variantes", con 6 → "6 variantes", 0 sucursales con stock → sin ítem; precio: **sin variantes → sin cifra de precio**, `min === max` → `value` único sin sufijo, `min 12000` y `max 15500` → `value` `$ 12.000` con `suffix` `– $ 15.500` (formato exacto según `formatCurrency` sin decimales: probar con lo que devuelva `formatCurrency` y fijar el valor en el test); stock: contado → `42` y `u.`, con 2 variantes ilimitadas → `caption` "+ 2 ilimitadas"; **sin stock contado → "Ilimitado"**.
- [ ] **Paso 2: correr** `bun run test build-product-summary` → FALLA.
- [ ] **Paso 3: implementar** constructor, fetcher (`getProductAdminDetailAction`, cacheada) y textos; reescribir `ProductAdminDetailContent` con `DetailPageLayout`, manteniendo `StoreDetailPageHeader`, las pestañas y la lógica de vencimientos exactamente como están.
- [ ] **Paso 4: correr** `bun run test build-product-summary`, `bun run test messages-parity`, `bun run test product` → PASAN; `bunx tsc --noEmit` sin errores nuevos.
- [ ] **Paso 5: commit:** `feat: card resumen en el detalle del producto; el producto usa DetailPageLayout`.

---

## Tarea 8: cierre

**Archivos:** `agent-os/refactor-log.md`

- [ ] **Paso 1:** `bun lint` y `bunx tsc --noEmit` sin errores nuevos; `bun run test` completo pasa (si falla algo que no es de este trabajo, anotarlo en el recap sin tocarlo).
- [ ] **Paso 2: QA manual** con `bun dev`, en las 4 páginas, en modo oscuro y claro y a 375 px de ancho: la card se ve arriba a ancho completo; nada desborda ni se corta; con nombres largos el título baja de línea; los datos que faltan no dejan huecos; producto simple, producto con variantes y variante con 3 atributos; sucursal archivada; orden con y sin reserva; las cards de abajo se ven igual que antes. Anotar qué se probó y qué no.
- [ ] **Paso 3:** sumar al historial de `agent-os/refactor-log.md` una fila para este trabajo (versión, rama `refactor/detail-pages-industrial`, descripción de `DetailSummaryCard`, `DetailFigure`, `DetailMetaList` y `topSection`) y una línea en el catálogo "si necesitás X, usá Y": "resumen de una entidad arriba del detalle → `DetailSummaryCard`".
- [ ] **Paso 4: commit:** `docs: refactor-log con la card resumen de detalle`.
