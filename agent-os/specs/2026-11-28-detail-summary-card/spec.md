# Card resumen de las páginas de detalle (`DetailSummaryCard`): diseño

Fecha: 2026-11-28. Rama: `refactor/detail-pages-industrial`. Quién lo pidió: Horacio (el boceto lo vio y lo ajustó en la conversación; la maqueta final está en el chat, no en el repo).

## 1. Qué se quiere y por qué

Las páginas de detalle de **producto, variante, orden y sucursal** muestran hoy un grid de dos columnas de cards. Se suma **una card nueva de ancho completo arriba de todo** (las dos columnas juntas) con lo más relevante de la entidad, para entender de un vistazo qué se está mirando antes de bajar al detalle. Más adelante el mismo componente se va a usar en otras páginas de detalle, así que tiene que ser reutilizable y no atarse a una entidad.

## 2. Objetivos, no objetivos y antiobjetivos

**Objetivos**
- Un componente global `DetailSummaryCard` armado con componentes globales (`IndustrialCard`, `Badge`, `Title`, `Text`, `Typography`, `CopyButton`), con casi nada de CSS propio (solo la disposición flex/grid interna del componente nuevo).
- Los datos que la entidad no tiene **se muestran apagados y dicen que faltan** ("Sin teléfono", "Sin marca", "Sin descripción"); la línea de datos de cada entidad tiene siempre los mismos ítems. (Decisión del 2026-11-28: antes se omitían.) La excepción es el costo de la variante, que es una cifra y no un dato de la línea: sin costo no hay cifra.
- Los subtítulos van en color apagado.
- Funciona en celular (375 px): todo se apila en una columna.
- Cada entidad arma sus props con una función pura probada por separado.

**No objetivos**
- No se tocan las cards actuales (`OrderDetailsCard`, `ProductDetailsCard`, `VariantDetailsCard`, `BranchDetailsCard`): conservan su título, su total, sus badges y sus tiles. Por eso el nombre y el total de cada entidad se ven dos veces; Horacio lo decidió así ("todo se queda en el mismo lugar, solo se suma esta card por encima").
- No hay edición dentro de la card nueva (sin lápices): es solo lectura.
- Sin migración de base de datos ni campos nuevos.
- No se muestra el promedio de precios del producto (el rango min–max alcanza; si hace falta después, es otra tarea).

**Antiobjetivos** (sería un fracaso aunque "funcione")
- Que la card nueva duplique lógica de las cards actuales en lugar de reusar utilidades existentes (`formatCurrency`, `getInventoryStatus`, `productStatusBadgeVariant`, `branchOpenBadgeVariant`, `lifecycleBadgeVariant`, `paymentBadgeVariant`).
- Que agregue consultas pesadas a la base: toda consulta nueva tiene que reusar una cacheada.
- Que se rompa el layout con nombres largos o con muchas combinaciones de variantes.

## 3. Alternativas consideradas

| | Idea | Costo | Resultado |
|---|---|---|---|
| A | Componente nuevo `DetailSummaryCard` sobre `IndustrialCard` (con su tira real) + `topSection` en `DetailPageLayout` | Poco; no toca nada existente | **Elegida** |
| B | Agregar props "resumen" a `DetailsCard` | Mezcla dos cards en un componente; toca las 4 cards actuales | Descartada |
| C | Variante nueva de `IndustrialCard` sin tira y con un solo acento (como la captura original) | Cambia un componente usado en 10 archivos | Descartada: Horacio pidió usar la tira real |

## 4. Diseño

### 4.1 Estructura de la card

```
┌ TAG ─────────────────────────────────────── REV ┐   ← tira de IndustrialCard
│ Título [acento]                      [BADGE]     │
│ Subtítulo [chip]                     [BADGE]     │
│ ▣ meta · ▣ meta · ▣ meta     ETIQUETA  ETIQUETA │
│                              VALOR     VALOR    │
└─────────────────────────────────────────────────┘
```

Sin circulitos de estado en la tira. Marcas de esquina: las 4 de `IndustrialCard`. `tone="raised"` y `grainy`, como `DetailsCard`.

### 4.2 Componentes nuevos (`features/global/components/detail-summary-card/`)

- `DetailSummaryCard`: componente síncrono, sin hooks, que recibe todo ya traducido.
  - `tag: ReactNode`, `rev?: ReactNode` (van a la tira).
  - `title: string`, `titleAccent?: string` (parte del título en color primario).
  - `subtitle?: ReactNode`, `chip?: string` (etiqueta mono con borde al lado del subtítulo).
  - `badges?: DetailSummaryBadge[]` con `{ label, variant, tooltip? }`; se dibujan con `Badge`.
  - `figures?: DetailFigureProps[]` (de 0 a 3).
  - `meta?: DetailMetaItem[]`.
  - `className?`.
- `DetailFigure`: `{ label: string; value: ReactNode; suffix?: ReactNode; caption?: ReactNode }`. El `suffix` es la parte chica y apagada del valor (los decimales `,00`, el `u.`, el `– 15.500`).
- `DetailMetaList`: `items: DetailMetaItem[]` con `DetailMetaItem = { icon: ReactNode; value: ReactNode; label?: ReactNode; hidden?: boolean }`. `muted` apaga el valor (dato que falta). Descarta los ítems con `hidden`, `null`, `undefined` o `false` y no dibuja nada si no queda ninguno.
- `DetailSummaryCardSkeleton`: gemelo de carga (misma estructura, `Skeleton` global).
- Utilidades puras en `features/global/utils/`: `formatSummaryDate(date): string` (formato `26.11.26`) y `splitCurrencyDecimals(formatted): { main: string; decimals: string }` (separa `$ 4.100` de `,00`).
- `DetailPageLayout` recibe `topSection?: ReactNode`, de ancho completo, arriba del grid.

### 4.3 Qué muestra cada entidad

**Orden** (`order`: `saleNumber`, `customerName`, `placedAt ?? createdAt`, `branch?.name`, `lifecycleStatus`, `paymentStatus`, `items`, `total`, `currency`; la reserva sale de `getOrderReservationDeadlineData(orderId)`)
- `tag` "Registro de venta"; `rev` fecha `dd.MM.yy`.
- `title` "Orden", `titleAccent` `#<saleNumber>`.
- `subtitle` nombre del cliente (o "Cliente sin nombre", el texto actual `cardRow.unknownCustomer`); `chip` "Cliente" (etiqueta del rol, siempre presente).
- `badges`: estado de la orden y estado del pago (con los mapeos existentes) y, si la reserva tiene `expiresAt`, "Reserva activa" (`primary`).
- `meta`: fecha y hora completas; sucursal (si hay); "N productos · M u." (N = líneas distintas, M = suma de cantidades).
- `figures`: "Total de orden" con `formatCurrency(total, 'es-AR', currency)`, decimales como `suffix`. Sin leyenda de moneda ni de impuestos.

**Producto** (`AdminProductDetail`)
- `tag` "Ficha de producto"; `rev` "Alta dd.MM.yy" (`createdAt`).
- `title` nombre; `subtitle` descripción o, si no hay, "Sin descripción" (apagado, como todos los subtítulos); `chip` "Físico" o "Digital".
- `badges`: estado (`productStatusBadgeVariant`); "Destacado" (`muted`) si `isFeatured`; "Nuevo" (`muted`) si `isNew`; "Vencimientos" (`warning`) si `tracksExpiry`.
- `meta` (siempre los tres): marca (o "Sin marca", apagado); "N variantes" (apagado en 0); "N sucursales con stock" (apagado en 0).
- `figures`: "Precio" y "Stock total".
  - Precio: sin variantes → no se muestra la cifra; `priceRange.min === priceRange.max` → un solo valor; si no, `min` con el `– max` como `suffix`.
  - Stock total: `totalStock` con `u.` como `suffix` si hay stock contado, o "Ilimitado" si no; con `caption` "+ N ilimitadas" cuando algunas variantes no cuentan stock (mismo texto que la card actual, `INVENTORY_STATUS_MESSAGES.ALSO_UNLIMITED`).

**Variante** (`AdminVariantDetail`)
- `tag` "Variante"; `rev` el código de barras con `CopyButton` (o "Sin código de barras"). El SKU **nunca** va en la tira: es siempre parte del `subtitle`, con su `CopyButton`.
- Valores de atributos = `attributeValues.map(v => v.value)`.
  - 0 o 1 o 2 valores → `title` nombre del producto, `titleAccent` los valores unidos con " / " (si hay); `subtitle` "SKU …".
  - 3 o más valores → `title` los valores unidos con " / " (sin acento) y el `subtitle` es "<producto> · SKU …".
- `badges`: estado del producto; estado de stock (solo con stock contado: total 0 → "Sin stock" `danger`; alguna sucursal en nivel bajo o total en nivel bajo → "Stock bajo" `warning`; si no, ninguno).
- `meta` (siempre los tres): "N sucursales" (las que tienen inventario); "N con stock bajo" y "N sin stock" (cuentan solo con stock contado: en una variante ilimitada son 0). Apagados cuando el número es 0.
- `figures`: "Precio"; "Costo" solo si `cost != null`, con `caption` "margen N%" (`round((price − cost) / price × 100)`, se omite con precio 0); "Stock total" (igual que producto). Sin peso ni código de barras (siguen en la card de detalle).

**Sucursal** (`SerializedBranch` + nombre de la tienda + resumen de stock + medios de pago)
- `tag` "Sucursal"; `rev` nombre de la tienda con ícono de tienda.
- `title` nombre; `subtitle` dirección (o el texto actual "sin dirección", apagado).
- `badges`: "Abierta ahora" (`success`) o "Cerrada ahora" (`muted`) con `branchOpenBadgeVariant`, o "Archivada" (`outline`) si está archivada; "Principal" (`muted`) si `isMain`.
- `meta` (siempre los cinco): horario de hoy (o "Sin horario"); canales "Retiro · Envío" (o "Sin canales"); teléfono (o "Sin teléfono"); email (o "Sin email"); "N medios de pago" (o "Sin medios de pago"). Lo que falta va apagado.
- `figures`: "Stock en sucursal" con `totalUnits` y `u.`, y `caption` "N productos · N bajo · N sin stock". Archivada: sin cifra.

### 4.4 Datos y rendimiento

- Cada página suma un fetcher chico, dentro de su propio `Suspense` con `DetailSummaryCardSkeleton` de fallback, pasado como `topSection` del layout.
- Los fetchers reusan acciones que ya están cacheadas en la misma petición (`getOrderDetailAction`, `getProductAdminDetailAction`, `getVariantAdminDetailAction`). Los dos datos de sucursal (`getBranchStockSummaryService`, `getBranchPaymentMethodsData`) y la reserva (`getOrderReservationDeadlineData`) se envuelven en `React.cache` **si hoy no lo están**, para no consultar dos veces.
- El nombre de la tienda de la sucursal ya llega en la página (`getBranchWithStoreData` incluye `store`): se pasa como prop `storeName` a `BranchDetailContent`.

### 4.5 Textos

Todos en `messages/es.json` y `messages/en.json` (hay un test de paridad). Claves nuevas bajo `global.detailSummary` (compartidas) y, por entidad, bajo `orders.detail.summary`, `products.detail.summary`, `products.variantSummary` y `store.branches.detail.summary`. Se reusan los textos existentes siempre que existan.

### 4.6 Producto y el layout

El producto arma hoy su propio grid (`xl:grid-cols-[1.4fr_1.1fr]`) y las pestañas debajo. Pasa a `DetailPageLayout` (izquierda: info; derecha: imágenes y precios; `bottomSection`: pestañas) para tener un solo lugar con el `topSection`. No cambia cómo se ve.

## 5. Decisiones mías (revisar)

- El chip "Cliente" de la orden es la etiqueta del rol: aparece siempre junto al nombre.
- Con 3 o más atributos el título no lleva acento (en la maqueta el primero se veía en color; se simplifica).
- "Reserva activa" se muestra si existe fecha límite de reserva (`expiresAt`), sin comparar con la fecha de hoy.
- Fecha de la tira: `dd.MM.yy`, a mano en `formatSummaryDate`, sin `Intl`, para que no dependa del idioma.
- El estado de stock de la variante usa `getInventoryStatus` sobre el total y sobre cada sucursal.

## 6. Qué le queda al implementador

Tamaños y espaciado exactos (con las variantes de `Title`, `Text` y `Typography` existentes), los textos en inglés, los íconos de `lucide-react`, y el nombre de cada archivo de test.

## 7. Cambios posteriores al diseño (mismo día, pedidos de Horacio)

El diseño de arriba se implementó tal cual y después se ajustó. Lo que **ya no vale** de las secciones anteriores:

- **Las cards de abajo sí se tocaron:** a la card de detalle de cada entidad se le quitó el encabezado (nombre, subtítulo y dato a la derecha), y en la variante también los tiles. `DetailsCard` ya no exige esos datos.
- **Un dato que falta ya no se omite:** se muestra apagado y dice que falta ("Sin teléfono", "Sin marca", "Sin descripción", "Sin costo" no, que es una cifra). Ver §2.
- **El SKU de la variante** va siempre en el subtítulo; la tira muestra el código de barras.
- Se sumaron `StatTile tone`, `DragScroll`, `DetailListItem struckVariant` y `valueTooltip`, y las mismas ideas llegaron al detalle del turno de caja (`CashShiftDetail`).
- `formatSummaryDate` usa el huso de Argentina.

El detalle de cada cambio está en la fila de `agent-os/refactor-log.md` de la rama `refactor/detail-pages-industrial`.
