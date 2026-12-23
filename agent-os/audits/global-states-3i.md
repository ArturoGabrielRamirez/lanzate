# Análisis 3i: estados globales (vacío, error, carga)

> **Estado: terminado** (revisado el 2026-11-25). Las cuatro ramas están hechas: `empty-state` (v0.105.14), `error-state` (v0.105.15), `spinner-and-skeletons` (v0.105.21) y `route-boundaries` (v0.105.22). Lo que quedó de 404, sin permiso y URLs sin ruta está en [`not-found-and-errors.md`](not-found-and-errors.md). No incluye la tienda pública.

Informe del 2026-10-28, sobre `dev` v0.105.12. Los conteos salen de `grep` sobre `features/` y `app/` (sin `features/shadcn/components/ui/` y sin la tienda pública): son aproximados, sirven para ver el tamaño del trabajo.

## 1. Cómo está hoy

### Estado vacío ("no hay nada")
No existe un componente global. Cada pantalla arma el suyo y hay tres estilos:

| Estilo | Dónde | Cantidad aprox. |
|---|---|---|
| `Item` con `border-dashed opacity-50 hover:opacity-100`, ícono y texto | listas de órdenes, productos, ventas, inventario, empleados, facturación, notificaciones, lotes, POS | ~15 |
| `div` a mano con borde punteado, cuadro de ícono grande, `h3` y párrafo | `branch-list-container`, `activity-log-container` | 2-3 |
| Fila de tabla vacía (`DataTableEmpty`, ya global) | tablas de `DataTable` | ya resuelto |

Además hay 4 archivos dedicados a un vacío (`batch-list-empty-state`, `order-detail-empty-state`, `pos-empty-state`, `store-theme-empty-state`), que son el mismo `Item` con otro ícono.

Problemas concretos:
- `store-theme-empty-state.tsx` tiene el texto en español escrito en el código ("Sin temas configurados", "Crear primer tema"), sin pasar por `next-intl`.
- `activity-log-container.tsx` tiene "No activity found" y su descripción en inglés fijo.
- La opacidad al 50 % que sube a 100 % al pasar el mouse hace que el vacío parezca deshabilitado. Algunos lo aplican solo en escritorio (`md:`), otros siempre.
- El borde y el color del POS (`border-primary`) no coinciden con el resto.

### Estado de error
No existe un componente global.
- 8 fetchers de listas (productos, sucursales, vencimientos, reportes, campañas, inventario, etc.) arman el mismo recuadro rojo (`border-destructive/50 bg-destructive/10` con un `<p>`), cada uno con su copia. `product-list-fetcher` lo envuelve además en un `container` y un `div` vacío.
- `my-orders/page.tsx` tiene su propio `ErrorState` local (el único con ese nombre); `billing/page.tsx` y `invitation-error-page.tsx` tienen otros.
- De los 35 fetchers, unos 27 **no tienen ningún manejo de error visible** (detalle de producto, de variante, de orden, de sucursal, ajustes, MercadoPago). Falta confirmar uno por uno qué hacen cuando la acción falla; es lo que más conviene revisar en esta rama.
- Los errores de acciones en formularios se resuelven con `toast.error`, y eso no se toca.

### Estado de carga
- **Spinner**: no hay componente. `Loader2` con `animate-spin` aparece unas 48 veces en 32 archivos, más 9 `Loader`, 5 `RefreshCw` girando y 3 círculos hechos con `border` (en `AccountRemovedHandler`, `PasswordResetHandler` y `navi-chat-card`). Los tamaños van de `h-3` a `h-8`.
- **Skeleton**: sí hay `Skeleton` (shadcn) y 37 archivos de skeleton propios, bien repartidos. Pero quedan ~8 lugares con `animate-pulse` a mano:
  - `profile-tabs.tsx` (2 bloques).
  - Los fallbacks de `Suspense` de 3 páginas privadas: detalle de sucursal, detalle de orden, detalle de variante.
  - `pos-search-result-skeleton.tsx`, con colores fijos `zinc-800` que no siguen el tema.
  - `product-admin-sections-skeleton.tsx`, que arma clases como `` h-${...} ``: Tailwind no las genera, así que el alto puede salir mal.
  - Los `*-filters.tsx` (activity-log, products, sale-events, orders, branches): usan `animate-pulse` mientras cargan los filtros.
  - Quedan fuera los de la tienda pública.
- 16 textos "Cargando…" sueltos.

### Límites de ruta
Es el hueco más grande:
- **0 `error.tsx`**, **0 `loading.tsx`**, **0 `global-error.tsx`**. Solo hay un `not-found.tsx` (en `/u/[username]`).
- De 76 páginas, 27 usan `Suspense`; las otras 49 no muestran nada mientras cargan.
- Si una página lanza una excepción, Next muestra su pantalla genérica, sin estilo de Lanzate ni forma de reintentar.

## 2. Qué se propone

### Componentes nuevos en `features/global/components/`
- `EmptyState`: ícono, título, descripción opcional, acción opcional. Una sola cara: la del `Item` punteado que ya usa la mayoría, **sin** el truco de opacidad. Variante `compact` para tarjetas chicas y variante de página completa (la de `branch-list`/`activity-log`).
- `ErrorState`: ícono de alerta, título, descripción y botón "Reintentar" opcional (usa `router.refresh()`). Es el recuadro rojo de hoy, pero en un solo lugar.
- `Spinner`: tamaños `xs | sm | md | lg`, con `aria-label` y `role="status"`. Reemplaza `Loader2` suelto, los círculos de borde y el `Loader` del botón de envío. Los `RefreshCw` girando se dejan: ahí el ícono es la acción, no un indicador de carga.
- `Skeleton`: se usa el de shadcn, sin crear otro. Solo se reemplazan los `animate-pulse` a mano.

### Ramas (en orden)

| # | Rama | Qué hace | Tamaño |
|---|---|---|---|
| 1 | `refactor/empty-state` | `EmptyState` global; adoptado en ~15 listas y en los 4 archivos dedicados (que quedan como envoltorios finos o desaparecen); textos fijos a `next-intl` (es/en) | M |
| 2 | `refactor/error-state` | `ErrorState` global; adoptado en los 8 fetchers de lista, `my-orders`, `billing`; revisión de los ~27 fetchers sin manejo de error y arreglo de los que hoy fallan en silencio | M |
| 3 | `refactor/spinner-and-skeletons` | `Spinner` global (~32 archivos, mecánico); `animate-pulse` a mano → `Skeleton`; corrección del skeleton con clases dinámicas y de los colores `zinc` | M |
| 4 | `feature/route-boundaries` | `error.tsx` en `(private)`, `stores/[subdomain]` y `profile`; `loading.tsx` en los tramos principales; `not-found.tsx` global; usa `ErrorState`. Cambia comportamiento (no es solo estética), por eso es `feature/` | M |

La 4 depende de la 2 (usa `ErrorState`); las 1 y 3 son independientes. Se prueban por separado.

## 3. Lo que NO se toca
- Tienda pública: `features/storefront` y `app/[locale]/s/...` (incluye `buyer-orders-container`, `order-tracking-client`, `add-to-cart-button` y el fallback de la página de producto). Si Horacio quiere, cuando termine se aplican ahí.
- `DataTableEmpty`: ya es global.
- `toast.error` de formularios y acciones.
- `RefreshCw` girando como acción, `Skeleton` de shadcn y los skeletons propios que ya están bien.

## 4. Decisiones que hacen falta
1. **Look del vacío**: ¿borde punteado sin opacidad (recomendado) o conservar el 50 % → 100 % al pasar el mouse?
2. **Reintentar en `ErrorState`**: ¿botón que hace `router.refresh()` (recomendado) o solo el mensaje?
3. **Rama 4**: ¿entra en 3i o la dejamos como `feature/` aparte, más adelante? Recomiendo hacerla después de la 2.
4. **Fetchers sin manejo de error**: ¿los arreglo todos dentro de la rama 2 (recomendado) o solo los que hoy dan pantalla en blanco?

## 5. Corrección al revisar los fetchers (rama 2)
El análisis decía que ~27 fetchers no manejaban el error. Al leerlos uno por uno, la situación es mejor:
- **Detalle de producto, variante y orden (~17):** ya manejan el fallo con `notFound()`. Funciona, pero un error real de base de datos se muestra como 404. Distinguir "no existe" de "falló" se resuelve con `error.tsx` (rama 4), no acá.
- **Alertas opcionales (stock, contracargo, venta sin conexión, ajustes de alertas):** devuelven `null` a propósito.
- **MercadoPago (saldo y cobros):** capturan el error y no muestran nada, a propósito.
- **Sucursal (actividad, actividad de hoy, detalle) y vencimientos sin seguimiento:** llaman a la capa de datos sin `try/catch`. Si falla, la excepción llega al límite de ruta, que hoy no existe (rama 4).
- **Fallos que sí se mostraban mal o con texto fijo:** actividad y notificaciones (en inglés fijo), lotes de un producto (mostraba "sin lotes"). Se arreglan en la rama 2.
