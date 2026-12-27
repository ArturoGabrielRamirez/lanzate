# Plan: páginas de detalle con el estilo industrial

Estado: **plan cerrado y aprobado (2026-11-27), revisado contra `dev` v0.111.9; a implementar cuando se indique.** No se tocó código. Todas las fases van en **una sola rama** (`refactor/detail-pages-industrial`, desde `dev`), con una pausa de verificación visual entre fase y fase y un único PR al final.

## 1. Qué se quiere

Que el detalle de sucursal, producto, variante y orden dejen las tarjetas redondeadas (`BaseCard` / `DetailsCard`, 10 px) y usen el mismo estilo industrial que `/operations/cash-shifts/:id` (`IndustrialCard`: esquinas rectas, borde plano, marcas de esquina, tira mono arriba). Además:

1. **Sin perder nada de lo que hoy hace cada página** (lápices por campo, galería con lightbox, edición directa de precio y stock, mapa, pestañas, línea de tiempo, diálogos de reembolso, etc.).
2. **Contenido con piezas comunes**, no armado a mano en cada tarjeta, para que se vea igual siempre.
3. **Que las tarjetas se despeguen del fondo** de la página, en claro y en oscuro, **sin CSS suelto en las pantallas**: una prop nueva en el componente.

## 2. Punto de partida (verificado en `dev` v0.111.9)

| Pieza | Dónde | Qué es hoy |
|---|---|---|
| `DetailsCard` | `features/global/components/details-card/` | Tarjeta principal del detalle (cabecera icono + título + badges, título de la entidad, dato "meta", secciones). Sobre `BaseCard rounded="md" grainy divided`. La usan **4 archivos**: sucursal, producto, variante, orden |
| `DetailsSection` / `DetailsItem` | idem | Sección con título eyebrow y separador punteado / fila icono + etiqueta + valor + lápiz. `DetailsItem` es un `Item` con `rounded="md"` |
| `DetailHeroCard` | `features/global/components/detail-hero-card/` | `BaseCard rounded="md" grainy`. La usan el mapa de la sucursal, la galería del producto y el hero de la orden |
| Tarjetas laterales en uso | Sucursal: `branch-employees-info-card`, `branch-detail-actions-card`. Producto: `product-pricing-card`. Variante: `variant-detail-actions-card`. Orden: `order-detail-payments-list`, `order-detail-fulfillment` (con `fulfillment-card`), `order-detail-customer`, `order-detail-actions-card` | `BaseCard` a mano con `rounded="md" size="sm" padding="none" grainy divided` y la cabecera `<span className="opacity-70 …">` repetida |
| Avisos de la orden | `offline-sale-alert`, `order-mp-payment-issues-alert`, `order-reservation-card`, `order-stock-alert` | `div` con `rounded-lg`, borde y fondo de paleta (`amber-500`) a mano. **Quedaron fuera de `refactor/text-and-notices`**, que pasó los demás avisos a `BaseSurface variant` con `role` (`mp-chargeback-alert` ya está así, pero con `rounded="md"`) |
| Contenido de las tarjetas | varios | Mezcla de `DetailsItem`, `StatTile`, `Item`, `Button`, `Text` y bloques `div` con `rounded-md/lg/xl` sueltos. En el turno de caja, `DetailRow` local, `<table>` y `<ul>` a mano |
| Esqueleto de la página | `DetailPageLayout` | Común a los 4 detalles **y** al turno de caja. No hace falta tocarlo |
| Skeletons | `DetailsCardSkeleton`, `DetailSideCardSkeleton`, `DetailRowsSkeleton` y los de cada página | Copian la forma de las tarjetas redondeadas |

**Código muerto encontrado** (nadie lo importa, verificado con grep): `branch-opening-hours-card`, `branch-inventory-kpis-card`, `branch-top-products-card`, `branch-payment-methods-section` (ya anotado como pendiente en el refactor-log §6), `branch-detail-header`, `product-inventory-card` y `product-categories-tags-card`. No se migran: se borran (ver 6).

**Fuera de los detalles, pero comparten piezas que se cambian**: `StatTile` lo usan también los pasos de la importación de productos (`import-preview-step`, `import-done-step`) y `DetailSideCardSkeleton` el skeleton del Balance (`balance-skeleton`). Se revisan en la pausa de la fase que los toca.

Fondos (de `app/globals.css`): claro, página `oklch(95.2% 0.024 83)` (crema) y tarjeta `oklch(1 0 0)` (blanco). Oscuro, página `0.15` y tarjeta `0.20`. `IndustrialCard` y `BaseCard` usan `bg-card`.

## 3. Decisiones de diseño

### 3.1 Principio: conservar los componentes que ya comparten las páginas

Los detalles ya comparten `DetailPageLayout`, `DetailsCard`, `DetailsSection`, `DetailsItem`, `DetailHeroCard`, `StatTile` y los skeletons. **Se conservan con el mismo nombre; solo cambia su código interno** para apoyarse en `IndustrialCard`. Así los archivos de las páginas casi no se tocan y cualquier otra pantalla que los use cambia a la vez.

Lo único que se agrega es donde hoy **no hay** componente común:

- **Tarjeta lateral**: en vez de migrar cada `BaseCard` lateral repitiendo la cabecera, se extiende `DetailHeroCard` (ya lo usan 3) para que sea la tarjeta lateral de todas: recibe `title`, `action`, `footer` y `children`, sin icono. Lo que hoy pasa como hijos `BaseCardHeader`/`BaseCardContent` se adapta en los 3 que lo usan.
- **`DetailActionsCard`**: reemplaza las 3 tarjetas de acciones (sucursal, variante, orden).
- **`DetailListItem`**: reemplaza los `<ul>`/`<li>` armados a mano (pagos, movimientos, ajustes, correcciones).

### 3.2 La superficie: `IndustrialCard` con opciones nuevas

Cambios al componente (todos con `cva` en un `industrial-card-variants.ts` nuevo, como `base-surface-variants.ts`; ninguno en las pantallas):

- **`tone`**: `default` (hoy, `bg-card`) y `raised` (ver 3.5).
- **Cabecera sin icono**: título en mono a la izquierda (`tag`) y badges o lápiz a la derecha (`rev`, o la prop nueva `action` para botones). La prop `icon` de `DetailsCard` se elimina y se quita de los 4 archivos que la pasan.
- **Tira de cabecera con fondo propio** (`bg-muted/40`): aspecto de placa de datos y ayuda a separar la tarjeta del fondo.
- **`footer`** opcional, para botones como "Ver empleados".
- **Hover de la cabecera** (`opacity-70 → 100`, hoy repetido a mano) dentro del componente.

Lo que **no** cambia: esquinas rectas, marcas de esquina (el `overflow-hidden` las recorta y se deja así por decisión del equipo), `grainy` y `overflow-hidden` (el grano lo necesita).

### 3.3 Las piezas del contenido

| Patrón | Pieza | Estado |
|---|---|---|
| Sección con título | `DetailsSection` | Existe. Título con `Text size="eyebrow"` |
| Fila dato + valor (+ icono + lápiz) | `DetailsItem` | Existe. El `icon` pasa a opcional; sin icono reemplaza al `DetailRow` del turno de caja |
| Número destacado | `StatTile` | Existe. Pasa a radio de 4 px |
| Lista de registros | **`DetailListItem`** | **Nuevo** |
| Botones apilados | **`DetailActionsCard`** | **Nuevo** |
| Imagen o mapa (sin padding) | `DetailHeroCard` con el contenido al ras | Existe |
| Información vacía | `EmptyState` | Existe (el vacío de las pestañas del producto, `rounded-xl` a mano, pasa a este) |
| Avisos | `BaseSurface variant="warning\|destructive\|info\|success"` con `role`, `rounded="control"` | Existe; es la decisión de `refactor/text-and-notices`. Se migran los 4 avisos a mano de la orden y se pasan a `control` los que ya son `BaseSurface` |
| Tabla dentro de una tarjeta | `IndustrialTableShell` + header/row | Existe; reemplaza el `<table>` del turno de caja (también es un punto de la 3h, §8.4 de la auditoría) |
| Textos | `Text` (`tone`, `mono`, `tabular`, `caption`, `2xs`, `eyebrow`) y `Title` | Existe. **Nada de `<p>`/`<span>` con clases de texto** en lo que se toque; las trampas de `Text` del refactor-log §7 aplican (`weight` hereda, `mono` sin `tabular`) |

### 3.4 Radio de 4 px adentro

La tarjeta es de esquinas rectas. **Todo lo de adentro usa el radio global de 4 px** (`rounded="control"` en `Item`/`BaseSurface`, `FIELD_RADIUS_CLASSNAME` donde no hay prop; nunca `rounded-[4px]` suelto): filas, caja del icono (`iconRounded` suma `control`, hoy solo `md` y `full`), `StatTile`, avisos, miniaturas y galería, el aviso del mapa y del hero de la orden, tablas. Los `rounded-md/lg/xl` sueltos dentro de las tarjetas migradas se reemplazan al migrar cada una.

### 3.5 Tono para despegar la tarjeta del fondo

- Prop `tone="raised"`, usada por los componentes globales de detalle. Debe destacar **en claro y en oscuro**.
- **Oscuro**: `bg-card` mezclado con un 3 % de `foreground` (`color-mix`, sin tocar `--card` ni la paleta). Sube de 0.20 a unos 0.22; se ajusta a ojo (2–4 %).
- **Claro**: la tarjeta ya es blanca sobre crema y el blanco no se puede aclarar. Se destaca con un borde algo más marcado y la tira de cabecera tintada. Por eso la variante se declara distinta con `dark:`.
- No se vio en pantalla todavía: se ajusta en la pausa de la fase 1.
- Descartado: `bg-muted` o `bg-secondary` (en oscuro `muted` es 0.25, un salto grande).
- Más adelante se puede subir `tone` a `BaseSurface`. No va en esta rama.

### 3.6 El grano se mantiene

- **A favor:** las `BaseCard` y las tarjetas de tienda lo tienen; en oscuro ayuda, con el tono y la tira, a despegar la tarjeta del fondo plano. No cuesta rendimiento.
- **En contra:** es lo único "orgánico" de un estilo plano; en claro (`mix-blend-overlay`, 0.65) es lo más visible.
- **Cómo:** `DetailsCard` y `DetailHeroCard` lo activan por dentro; las pantallas no lo repiten. El turno de caja lo suma en la fase 4.
- **Verificación:** en la pausa de la fase 1 se compara con y sin grano, en claro y oscuro. Si en claro molesta, queda solo en oscuro.

### 3.7 Qué queda igual en cada página

- **Sucursal**: lápiz por fila con su paso del formulario (`editTrigger(2…6)`), lápiz oculto si está archivada, barra de actividad (`subheaderSlot`), aviso de archivada, mapa con el estado sin dirección, tarjeta de empleados (con "Ver empleados" solo si puede gestionarlos), acciones, historial inferior.
- **Producto**: galería con lightbox y su lápiz de medios (escritorio y la grilla de celular), tarjeta de precios con gráfico y `StatTile`, pestañas (variantes, lotes), edición directa de precio y stock (`VariantPriceInlineEdit`, `VariantStockAdjust`), `LockedEditPencil`, toggle de vencimientos, línea de tiempo.
- **Variante**: línea de tiempo del producto dentro de la tarjeta, acciones, stock por sucursal, variantes hermanas, lotes.
- **Orden**: avisos (contracargo, venta offline, pagos de MP, reserva, stock), hero de cumplimiento, pagos con sus diálogos (agregar, cambiar método, reembolso), entrega, cliente (con su tamaño en celular), acciones, línea de tiempo, atajos de teclado.

Cada fase se prueba contra esta lista antes de cerrarla.

### 3.8 El lenguaje del turno de caja, dentro de las tarjetas de detalle (agregado tras la Fase 1)

Pedido al ver la Fase 1: el turno de caja es la referencia, y no alcanza con el marco. Las tarjetas de detalle también tienen que tomar:

1. **Línea divisoria debajo de cada fila** (`border-b border-border/40`, sin la última). Hecho en `DetailsItem`.
2. **Colores muteados vs sólidos**: etiqueta muteada, valor sólido (sin el truco de opacidad 70 → 100). Hecho en `DetailsItem` y en el título de `DetailsSection`.
3. **Tiles cuadrados en fila** antes del listado: `StatTile` pasa a ser el tile cuadrado del turno de caja (borde plano, etiqueta muteada, valor mono sólido, `highlight` con borde primario). Hecho el componente; falta **decidir y armar en cada detalle qué va en esa fila** (ver abajo).
4. **Mini tablas** para valores tabulares: `IndustrialTableShell` (hoy solo previsto para el turno de caja en la Fase 4). Falta ver en qué tarjetas de los 4 detalles hay datos que son tabla (pagos de la orden, stock por sucursal de la variante).

### 3.9 Decisiones de la revisión de la Fase 1 (tiles, timelines y tablas)

**Tiles y línea de tiempo.** El timeline desplegado de la orden y del producto ya son tiles en fila (un resumen de estado a la izquierda y los pasos a la derecha), solo con otro estilo. Decisión: **un solo componente, `StatTile`**, extendido con piezas opcionales: `icon` suelto o en caja tintada (`iconVariant`), `label`, `value` (cifra mono o texto), `description`, `align="center"`, `dimmed` (paso futuro) y `highlight`. Hecho el componente y reusado en el turno de caja (los 3 tiles del cierre).
- Los pasos de `timeline-full` (orden) y `product-timeline-full` pasan a `StatTile`; los conectores y el pulso del paso siguiente se resuelven en un contenedor común (a definir en la fase 1c). El timeline de la sucursal agrupa órdenes por hora (no son pasos) y queda como está, con radio de 4 px.
- Los tiles de cifras (orden: total, pagado, saldo, ítems; sucursal y variante: las filas de Productos/Variantes/Sin stock e Inventario) van en una prop `tiles` de `DetailsCard`, encima del timeline. El producto no suma tiles: ya los tiene su tarjeta de precios.

**Tablas.** Verificado: `DataTable` (`features/global/components/table/`) es TanStack + `<Table>` de shadcn, con orden, subfilas y estado de carga, y su tipo `ColumnDef` (`id`, `header`, `accessor`, `cell`). Las tablas industriales (`IndustrialTableShell/Header/Row`) son el marco con grillas escritas a mano (10 pantallas). Decisión: una **capa mínima de datos** sobre las piezas industriales, que reusa el vocabulario `ColumnDef` del `DataTable` (misma forma de columnas, sin TanStack, sin orden ni subfilas) y renderiza con el estilo del turno de caja (filas planas con divisoria `border-border/40`, fila de totales opcional, apilada en celular). No reemplaza al `DataTable` ni toca las 10 pantallas actuales. Usos: stock por sucursal de la variante y los métodos del turno de caja. **Los pagos de la orden quedaron como lista (`DetailList`), no como tabla**: cada pago lleva fecha, caja, proveedor, referencias con botón de copiar, importe con notas, estado, acciones y reembolsos anidados, y no cabe en columnas de una tarjeta lateral; el total y el saldo ya están en los tiles de la tarjeta principal.

**Reuso en el turno de caja.** Todo lo que se arme para los detalles se aplica también en `operations/cash-shifts/[shiftId]` (tiles, filas con divisoria, tabla); en la fase 4 queda verificado que ese detalle no tiene piezas propias duplicadas.

## 4. Fases

**Una sola rama, un commit (o más) por fase, un PR al final.** El plan (este archivo) va en el primer commit.

**Regla de trabajo: después de cada fase me detengo** y digo qué cambió visualmente y en qué pantallas (ruta, qué mirar, claro, oscuro y 375 px), incluidos los skeletons (recargando la ruta). No empiezo la fase siguiente hasta que se confirme.

**Rutas para verificar** (todas bajo `/[locale]/stores/[subdomain]/`):

| Pantalla | Ruta |
|---|---|
| Detalle de sucursal | `operations/branches/[branchId]` |
| Detalle de producto | `products/[productId]` |
| Detalle de variante | `products/[productId]/variants/[variantId]` |
| Detalle de orden | `orders/[orderId]` |
| Detalle de turno de caja | `operations/cash-shifts/[shiftId]` |
| Balance (usa `DetailSideCardSkeleton`) | `analytics/balance` |
| Importar productos (usa `StatTile`) | diálogo "Crear producto" de `products`, opción importar |
| Otras `IndustrialCard` (para la fase 0) | `/[locale]/stores` (tarjetas de tienda) y `/[locale]/new-sale` (POS) |

Para la orden conviene tener a mano una orden con pago, una con envío o retiro y, si existe, una con aviso (reserva, stock o venta offline). Para la sucursal, una con dirección y otra sin ella (mapa vacío), y una archivada.

**Fase 0 — Base** (sin cambios visibles: nada usa todavía las opciones nuevas)
- `IndustrialCard`: `tone`, `action`, `footer`, tira tintada, hover de cabecera; `industrial-card-variants.ts`.
- `Item`: `iconRounded="control"`.
- Tests del componente y de `Item`.
- **Qué mirar:** que nada cambió. Tarjetas de tienda en `/stores`, tarjetas del POS en `/new-sale` y el turno de caja se ven igual que antes.

**Fase 1 — Tarjetas globales de detalle** (cambian las 4 páginas a la vez)
- `DetailsCard`, `DetailsSection`, `DetailsItem` y `DetailHeroCard` sobre `IndustrialCard` con `tone="raised"` y grano. `DetailHeroCard` suma `title`, `action` y `footer`; se adaptan sus 3 usos (mapa, galería, hero de la orden). `DetailsCard` pierde `icon` (4 archivos).
- `DetailsCardSkeleton` y `DetailSideCardSkeleton` con la forma nueva.
- Radio de 4 px dentro de esas tarjetas (filas, iconos, aviso del mapa y del hero, galería).
- **Qué mirar:** en los 4 detalles, la tarjeta principal (izquierda) con esquinas rectas, tira mono sin icono, tono un poco más claro que la página y filas con radio de 4 px; en la columna derecha, el mapa de la sucursal, la galería del producto y el hero de la orden con el mismo marco. Lápices de cada fila funcionando. Skeletons de los 4 detalles y del Balance con la forma nueva. Ajustar tono, borde y grano en claro y oscuro antes de seguir.
- **Todavía redondeadas al cerrar esta fase** (esperado): las otras tarjetas de la columna derecha.

**Fase 1b/1c — Tiles y timelines** (agregada tras la revisión de la Fase 1)
- Prop `tiles` en `DetailsCard` y fila de tiles en orden, sucursal y variante (ver 3.9).
- Pasos de los timelines de orden y producto sobre `StatTile` con conectores.
- **Qué mirar:** los tres detalles con la fila de tiles; el timeline desplegado de la orden y del producto con tiles cuadrados, sus conectores y el paso siguiente resaltado.

**Fase 2 — Piezas nuevas**
- `DetailActionsCard`, `DetailListItem` y la capa de tabla de datos (ver 3.9).
- Migrar las 3 tarjetas de acciones.
- **Qué mirar:** la tarjeta "Acciones" de sucursal, variante y orden: mismo marco, mismos botones y mismo comportamiento (editar, ir a la tienda, archivar, acciones de la orden según su estado y permisos).

**Fase 3 — Tarjetas laterales y avisos, página por página** (de `BaseCard` a `DetailHeroCard` extendido)
- 3a Sucursal: empleados.
- 3b Producto: precios (`StatTile` a 4 px; revisar la importación de productos en la pausa) y el vacío de las pestañas a `EmptyState`.
- 3c Variante: lo que quede después de la fase 2.
- 3d Orden: pagos (`payment-card-row` por dentro), entrega (`fulfillment-card`), cliente; los 4 avisos a mano a `BaseSurface variant` con `role`, y los avisos que ya son `BaseSurface` a `rounded="control"`.
- Una pausa por página. **Qué mirar:** al terminar cada página, ninguna tarjeta redondeada en su columna derecha; en la orden, cada aviso con su color de estado y radio de 4 px; en el producto, la importación de productos con los `StatTile` nuevos.

**Fase 4 — Turno de caja**
- `DetailRow` → `DetailsItem` sin icono; `<table>` → `IndustrialTableShell`; listas → `DetailListItem`; `tone="raised"` y grano como los otros detalles; skeleton al día.
- **Qué mirar:** un turno cerrado (todas las tarjetas visibles: cierre, métodos, movimientos, pagos, ajustes, correcciones) y uno abierto. Mismo tono y grano que los otros detalles; la tabla de métodos como las tablas industriales; "Corregir conteo" e "Imprimir" funcionando.

**Fase 5 — Limpieza**
- Borrar los 7 archivos sin uso de la sección 2 (volviendo a buscar quién los importa justo antes), con sus tipos y constantes si quedan huérfanos.
- **Qué mirar:** nada cambia en pantalla; `tsc`, `bun lint` y los tests pasan.

**Fase 6 — Cierre**
- `refactor-log.md`: fila del historial; catálogo ("Tarjeta de detalle", "Tarjeta lateral", "Tarjeta de acciones", "Lista de registros", y el recuento de `IndustrialCard`, que dice 10 y hoy son 18); la decisión de tarjetas (§4 "BaseCard e IndustrialCard" y §6 punto 5, ver 6.1); el pendiente de `branch-payment-methods-section` como hecho.
- `audits/global-components.md`: el `<table>` del turno de caja de §8.4 como hecho.
- Notion.
- PR a `dev`. El bump de versión, después del merge.

**Fuera de este plan**: las partes de abajo de cada detalle (lista de variantes, ítems de la orden, historial de la sucursal, contenido de las pestañas), los diálogos que se abren desde el detalle (reembolso, cancelar, ajuste de stock), el `BaseCard` del resto de las pantallas y subir `tone` a `BaseSurface`.

## 5. Riesgos y cuidados

- **Skeletons**: cada fase cambia las tarjetas y sus skeletons a la vez. Cada skeleton con la misma forma que la tarjeta cargada: tira de cabecera, esquinas rectas, mismo tono, mismas alturas.
- **Tests, sin palabras sueltas**: `bun run test <palabra>` también corre los `*.integration.test.ts` que coincidan, y esos escriben en la base compartida (refactor-log §7). Por ejemplo `products` arrancaría `admin-stock-closed-branches.integration.test.ts`. Se corren **archivos concretos**: `details-item.test.tsx`, `cash-shift-detail.test.tsx`, `variant-card-row.test.tsx`, `variant-stock-adjust.test.tsx`, `variant-stock-display.test.tsx`, `stock-adjust-form-*.test.tsx`, `order-detail-fulfillment.test.tsx`, `order-detail-payments-cash.test.tsx`, `order-detail-refund-cash-source.test.tsx`, `order-detail-refund-permission.test.tsx`, `order-stock-alert.test.tsx`, `fulfillment-action-buttons.test.tsx`, `order-detail-keyboard-shortcuts.test.ts`, más los tests nuevos de `IndustrialCard`, `DetailActionsCard` y `DetailListItem`. Nunca los `*.dbtest.ts`.
- **`tsc` y `bun lint`** al cerrar cada fase (y la trampa del archivo local corrupto de `access-gating` del §7).
- **Contenido al ras**: la galería y el iframe del mapa sin redondeo tienen que quedar pegados al borde.
- **Móvil**: lápices visibles en pantallas táctiles (`pointer-coarse`), columnas apiladas y el cliente de la orden (cambia de tamaño en celular), a 375 px.
- **Caché de Turbopack** al cambiar de rama con el servidor andando: borrar `.next` si aparecen errores raros.

## 6. Decisiones

Tomadas con el equipo:
1. Cabecera sin icono: solo título en mono.
2. Las tarjetas destacan en claro y oscuro, con el mismo estilo industrial.
3. El turno de caja entra.
4. Grano: se mantiene, a confirmar visualmente en la fase 1.
5. Una sola rama, pausa de verificación entre fases, PR, refactor-log y Notion al final.
6. **Criterio de tarjetas en los detalles** (cambia el refactor-log §6, decisiones del 2026-10-22, punto 5, y §4 "BaseCard e IndustrialCard"): en las pantallas de detalle **todas las tarjetas son `IndustrialCard`**; la principal se distingue por el título grande de la entidad. En el resto de la app sigue el criterio viejo (`IndustrialCard` para la tarjeta principal, `BaseCard` para las secundarias). Se escribe en la fase 6.
7. **Se borran los 7 archivos sin uso** (fase 5).
8. **Los 4 avisos a mano de la orden entran** (fase 3d): pasan a `BaseSurface variant` con `role` y `rounded="control"`.

Supuestos de implementación (no cambian lo que se ve):
- Iconos de las filas (`DetailsItem`): se mantienen porque su color dice si el dato está cargado; el `icon` pasa a opcional para poder sacarlos después.
- Nombres: `industrial-card-variants.ts`; `DetailActionsCard` y `DetailListItem` en `features/global/components/`, con tipos en `features/global/types/`; rama `refactor/detail-pages-industrial`.
