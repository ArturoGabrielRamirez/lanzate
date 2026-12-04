# POS /new-sale: carga inicial rápida y búsqueda unificada: requisitos

Pedido de Arturo, 2026-12-01. Leyenda: ✅ decidido, 💡 nota o sugerencia, ❓ abierto.

## 1. Qué hay hoy (investigado leyendo el código; todavía sin medir tiempos)

La pantalla `/new-sale` tarda en cargar. La causa principal es una **cascada de server actions** que Next encola de a una por cliente (`node_modules/next/dist/docs/01-app/02-guides/server-actions.md`, «Sequential dispatch on the client»).

- `PosPage` (`features/sales/components/pos-page.tsx`) es `'use client'` y `app/[locale]/(private)/new-sale/page.tsx` no precarga nada: el POS hidrata vacío y recién ahí empiezan los pedidos.
- Orden real de los pedidos al entrar (cada uno paga proxy + `requireAuth` con `getUser()` a Supabase Auth + consulta del usuario):
  1. `getPosStoresAction` (`PosStoreSelector`). **Bloquea a todos los demás**: nada sabe la tienda hasta que vuelve.
  2. `getStoreBranchesAction` (`PosBranchSelector`).
  3. `getLastSaleNumberAction` (`PosSaleNumber`).
  4. `getLastSaleNumberAction` otra vez (`usePosSaleNumber`, `pos-page-content.tsx:127`). **Duplicado del 3.**
  5. `getStoreCheckoutSettingsAction` (`pos-page-content.tsx:154`).
  6. `getMyCashShiftAction` (`useMyCashShift`). Con el modo de caja recordado, `isSaleGatePending` oculta **toda la grilla** hasta que vuelve (`pos-page-content.tsx:453`).
  7. `getTopProductsAction` (`PosTopProducts`): un `groupBy` sobre `orderItem` de toda la tienda. Decorativo.
  8. `getLastOrdersAction` (`PosLastOrders`). Decorativo.
  9. `getStoreBranchesAction` otra vez (`usePosBranchesState`, con el flag de cajas). **Duplicado del 2.**
- `PrivateShell` (`features/layout/components/private-shell.tsx`) espera en serie `requireAuth`, `headers()`, `getLegalContentService`, `getUserSubscriptionData` y `getFirstStoreIdData`. Varios son independientes entre sí. No hay `loading.tsx` para `new-sale` (otras rutas privadas sí lo tienen).
- La búsqueda de productos (`usePosProductSearch`) espera 300 ms y después encadena `getProductsAction` y, en paralelo entre sí pero después de aquel, `getPosVariantPricesAction` y `getPosStockAvailabilityAction`. Son 3 server actions en la cola cada vez que se escribe.
- `PosStoreSelector` y `PosBranchSelector` pasan de la barra de escritorio a `PosHeader` (móvil o pantalla completa) y cada remontado repite sus pedidos. Si `useIsMobile` arranca en `false` y corrige a `true`, en móvil la cascada corre dos veces (sin verificar).
- `getTopProductsAction` y `getStoreBranchesAction` no llaman a `requireAuth` ni a `requireStoreAccessForAction`.
- Los diálogos (checkout, abrir y cerrar caja, movimientos, pago a proveedores) y los drawers se importan de forma estática y se montan siempre.

## 2. Problema

El POS tarda demasiado en poder usarse: hay unos 9 pedidos en fila antes de que aparezca todo, la grilla puede quedar oculta esperando el turno de caja, y cada búsqueda gasta 3 pedidos más en la misma cola.

## 3. Decisiones

- ✅ **Alcance (2026-12-01).** Solo dos cosas: (1) mejorar la carga inicial y (2) unificar la búsqueda de productos en una sola llamada con precio y stock. **No** se hace réplica local (IndexedDB, Dexie, MiniSearch ni similares): queda para más adelante, solo si la búsqueda sigue lenta o se pide vender sin conexión con el catálogo completo.
- ✅ **Una sola llamada de arranque.** Lo necesario para vender (tiendas del usuario, sucursales de la tienda elegida, turno de caja y ajustes de checkout) se pide en **una sola** acción de servidor, con las consultas en paralelo dentro de ella (`Promise.all`), y se comparte por contexto con todos los componentes del POS.
- ✅ **Sin duplicados.** Una sola carga de sucursales y una sola del número de venta, compartidas. Los selectores dejan de pedir por su cuenta, así que remontarlos (barra de escritorio ↔ `PosHeader`) no repite pedidos.
- ✅ **Lo decorativo va después.** «Top productos» y «Últimas órdenes» se piden solo cuando lo necesario para vender ya está en pantalla, con su skeleton, y no compiten con la carga inicial.
- ✅ **El shell en paralelo.** En `PrivateShell`, lo que no depende de lo anterior se pide con `Promise.all`, **sin cambiar ninguna de las puertas** (autenticación, cuenta anonimizada, borrado pendiente, aceptación de términos).
- ✅ **`loading.tsx` para `new-sale`**, con un skeleton del POS.
- ✅ **Los diálogos pesados se cargan a demanda** (`next/dynamic`) cuando se pueda sin romper el foco ni los atajos de teclado.
- ✅ **La búsqueda: una sola acción** que devuelve cada producto ya con su precio efectivo (campañas) y su stock vendible en la sucursal, con las mismas reglas que hoy. Reemplaza el trío `getProductsAction` + `getPosVariantPricesAction` + `getPosStockAvailabilityAction` solo en el POS. Mantiene los 300 ms de debounce, el filtro `ACTIVE`, la página de 20 y que el servidor revalide todo al cobrar.
- ✅ **Los índices de la búsqueda se verifican.** El plan mira si la consulta de búsqueda usa índices y propone cambios solo si hace falta. Cualquier migración tiene que ser aditiva (ver estándar sección 4).
- ✅ **No cambia lo que se cobra.** El precio, el stock y los lotes siguen calculándose en el servidor con las mismas reglas (`previewPosCartAction`, `createPosOrderAction`). Esto es una mejora de carga, no de reglas.
- ✅ **Offline.** El POS ya funciona sin conexión para cobrar (cola en IndexedDB y turno de caja guardado en el dispositivo). Ese comportamiento **no puede empeorar**: si falla el pedido de arranque, el POS sigue como hoy con lo que tenga guardado.
- ✅ **Medir antes y después.** Cada etapa deja anotado cómo se compara (cantidad de pedidos al arrancar y tiempo hasta poder vender), para saber si valió la pena.
- ✅ **Pipeline.** Con el flujo `feature-pipeline`, en la rama `perf/pos-new-sale-fast-load` (desde `dev`).
- ✅ **Decisiones del punto de control del plan (2026-12-01, Arturo):**
  - **Q1:** los datos de arranque se piden con una acción llamada desde el cliente (opción a).
  - **Q2:** se agrega control de acceso a `getTopProductsAction` y `getLastSaleNumberAction`; `getStoreBranchesAction` no se toca (la usa la tienda pública).
  - **Q3:** «Top productos» se recarga tras una venta, con un mínimo de 5 minutos entre recargas.
  - **Q4 (cambia el comportamiento de hoy):** los **empleados con permiso `can_create_orders` también reciben los ajustes de checkout** de la tienda en el POS (hoy solo los recibe el dueño y el empleado los tiene en `null`, así que no ve el monto mínimo de compra). Se aprovecha este trabajo para corregirlo. Ver requisito 12.
  - **Q5:** etapas 4 y 3 antes del 10/12; las 1 y 2 solo si la prueba manual en una tienda con caja «Obligatoria» se hace antes del 8/12.
  - **Q6:** una búsqueda sin acceso a la tienda devuelve lista vacía.
  - **Q7:** el umbral del índice se decide con los números de la etapa 7.
  - **Q8:** la etapa 8 (ajustes de checkout para empleados) se mergea antes del 10/12, junto con las etapas 4 y 3. Si la prueba manual con empleado no se puede hacer antes del 8/12, pasa a ir con las etapas 1 y 2.
  - **Q10 (2026-12-01, Arturo):** también se corrigen los **medios de pago por sucursal** para el empleado con `can_create_orders` en el checkout del POS (hoy las acciones de medios exigen `can_manage_branches`, el empleado recibe `null` y ve todos los medios aunque la sucursal tenga alguno apagado). Ver requisito 13.
  - **Q11 (2026-12-01, Arturo):** si los medios de pago de la sucursal no se pueden cargar en el checkout del POS: con error del servidor no se ofrecen medios, hay un aviso con «Reintentar» y no se confirma un cobro con pago; sin conexión se ofrecen los seis medios, el cobro va a la cola offline y hay un aviso.
  - **Q9:** el detalle de orden (`order-detail-payments-fetcher.tsx`) tiene la misma restricción de dueño; solo se anota como hallazgo para la zona de ventas, no se corrige acá.
- 💡 **Cómo entregar los datos de arranque queda para el plan:** (a) una server action llamada desde el cliente (cambio más chico) o (b) cargarlos en el servidor desde `page.tsx` y pasarlos como props (el POS llega con datos, cambio más grande). Esperado: el plan compara las dos y recomienda una; el usuario decide en el punto de control. Hay una restricción: la tienda y la sucursal «recordadas» viven en `localStorage`, así que el servidor manda todas las tiendas y el cliente elige.
- 💡 **Falta de verificación de acceso.** `getTopProductsAction` y `getStoreBranchesAction` no verifican acceso. La nueva llamada de arranque sí tiene que hacerlo. Qué hacer con las actions viejas (corregirlas ahora o anotarlo para después) lo decide el usuario en el punto de control.
- 💡 `getProductsAction` pertenece a productos, fuera del POS: el plan tiene que listar en la sección de zonas compartidas todo archivo de productos que toque, para avisarle a Horacio.

## 4. Requisitos

1. Una acción de arranque del POS, con `actionWrapper`, que verifica autenticación y acceso a la tienda con las mismas reglas que las acciones actuales y devuelve tiendas, sucursales, turno de caja y ajustes de checkout de la tienda pedida.
2. Un contexto o proveedor del POS que guarda esos datos y reemplaza los pedidos propios de `PosStoreSelector`, `PosBranchSelector`, `usePosBranchesState`, `usePosSaleNumber`, `PosSaleNumber`, `useMyCashShift` y el `useEffect` de ajustes de checkout.
3. Cambio de tienda: pide solo lo que depende de la tienda (sucursales, turno de caja, ajustes de checkout, número de venta), sin repetir lo demás.
4. «Top productos» y «Últimas órdenes» difieren su pedido hasta que el POS ya se puede usar, y siguen recargándose tras cada venta (`POS_SALE_COMPLETED_EVENT`) y al cambiar el turno.
5. `PrivateShell` pide en paralelo lo independiente, con las mismas puertas y en el mismo orden de decisión.
6. `app/[locale]/(private)/new-sale/loading.tsx` con skeleton, usando los componentes globales (ver `agent-os/refactor-log.md`).
7. Una acción de búsqueda del POS que devuelve productos con variantes, precio efectivo, nombre de campaña, stock vendible y vencido, en una sola respuesta, y un `usePosProductSearch` que la usa.
8. Tests: lo nuevo con tests unitarios (`bun run test`); lo que escribe o lee la base como `*.dbtest.ts`, escritos pero **no corridos** salvo que Horacio lo pida. Casos clave: sin conexión, cambio de tienda con carrito, modo de caja recordado, caja obligatoria, búsqueda con campaña y con stock vencido.
9. Todos los textos nuevos en `messages/es.json` y `messages/en.json`.
10. Sin cambios en el esquema de Prisma salvo un índice aditivo si la verificación lo justifica. Sin tocar versiones de Prisma.
11. Documentación al día: fila en `agent-os/refactor-log.md` y notas en las auditorías que apliquen.
12. Ajustes de checkout para empleados (Q4): en el POS, los ajustes de checkout de la tienda (monto mínimo de compra, envío, pagos múltiples, reservas, fiado) los puede recibir también un empleado con `can_create_orders`, no solo el dueño. Un empleado sin ese permiso, o ajeno a la tienda, sigue sin recibirlos. Hay que revisar si el checkout del POS (que pide los suyos por separado) tiene la misma restricción y decidir si se corrige junto. Tests y prueba manual propios (empleado con y sin permiso).
13. Medios de pago por sucursal para empleados (Q10): en el checkout del POS, un empleado con `can_create_orders` recibe los medios de pago habilitados de la sucursal (y de la sucursal principal cuando corresponda) y ve solo los que la sucursal tiene prendidos, igual que el dueño. Un empleado sin ese permiso, o ajeno a la tienda, sigue sin recibirlos. No se ensanchan `getBranchPaymentMethodsAction` ni `getMainBranchPaymentMethodsAction` (las usan las pantallas de sucursales): el POS usa acciones propias, con el mismo criterio que los ajustes de checkout. Tests y prueba manual propios.
14. **Precarga de los datos del cobro (Q12 y Q13, pedido de Horacio, 2026-12-04).** Hoy, cada vez que se abre el diálogo de cobro (`PosCheckoutFormContent`, que se monta con `isOpen`), recién ahí se piden los medios de pago de la sucursal, los ajustes de checkout y el número de venta; al cerrar y reabrir se repiten los tres pedidos. Lo que se pide:
    - ✅ Los **medios de pago de la sucursal** se piden **una sola vez en inactividad**, cuando la grilla ya está lista (igual criterio que la precarga de diálogos de la etapa 5), y se reusan en cada apertura del cobro mientras no cambie la tienda ni la sucursal.
    - ✅ **Se vuelven a pedir** al cambiar de tienda o de sucursal, cuando el servidor rechaza un medio de pago (la recarga que ya existe) y con «Reintentar». Si la precarga falló (por ejemplo sin red), al abrir el cobro se reintenta sola, para recuperarse cuando vuelva la conexión.
    - ✅ **Frescura (Q12, decidido):** además, si al abrir el cobro los datos tienen más de **10 minutos**, se refrescan **en segundo plano y sin mostrar nada** (el cobro abre al instante con lo que hay). El motivo: que un medio apagado por el dueño no siga ofreciéndose durante horas.
    - ✅ **Alcance (Q13, decidido):** también salen del diálogo los otros dos pedidos: los **ajustes de checkout** y el **número de venta** se leen de lo que ya tiene el arranque (`PosStartupProvider`, etapa 2), con respaldo a pedirlos si esa parte del arranque falló. El diálogo queda con **cero pedidos al abrir**. El número de venta tiene que seguir subiendo tras cada cobro.
    - Lo que no puede cambiar: el servidor sigue siendo la autoridad al cobrar; `loading` sigue sin bloquear el confirmar; `error` y `offline` siguen como en la etapa 8b; la corrección de filas de pago con un medio ya no ofrecido tiene que correr también cuando los datos ya estaban cargados al montar el diálogo, leyendo `paymentsRef` y sin pisar la seña por defecto.
    - ✅ **Q14 (decidido, recomendación de la revisión 6):** el refresco por antigüedad (10 minutos) y la recarga tras un rechazo cubren los **tres** datos: medios, ajustes de checkout y número de venta. Cuando `ensureFresh` lanza un pedido (por ejemplo al recuperarse de `error` u `offline`), también refresca ajustes y número.
    - ✅ **Q15 (decidido, recomendación de la revisión 6):** tras un cobro a la cola sin red, el diálogo muestra el **último número conocido**, igual que el header (es solo para mostrar; la orden toma su número real al subir).
    - ✅ **Q16 (decidido por Horacio, 2026-12-04; mejora D20):** si un refresco silencioso de los medios falla y ya hay una lista cargada, el cobro **mantiene la última lista real**, sin aviso. Esto reinterpreta Q11 (i) solo para ese caso; un pedido bloqueante que falla (sin lista previa) sigue como en 8b (`error` u `offline`).
    - ✅ **Cache propio, no TanStack Query (decidido, 2026-12-04):** se mantiene el proveedor con su propia máquina de estados, siguiendo el patrón de `PosStartupProvider`. `@tanstack/react-query` está instalado pero no se usa en ningún archivo y no se activa.
    - 💡 **Hallazgo de la documentación de Next (`node_modules/next/dist/docs/01-app/02-guides/server-actions.md`, «Sequential dispatch on the client»):** las acciones del servidor se despachan de a una por cliente y no se paralelizan con `Promise.all` desde el cliente; para trabajo en paralelo hay que hacerlo dentro de una sola acción. Consecuencias: el «en paralelo» del efecto de la etapa 8b es solo aparente, y una precarga compite en la misma fila con los widgets diferidos y con las acciones de la persona (por ejemplo una búsqueda).
