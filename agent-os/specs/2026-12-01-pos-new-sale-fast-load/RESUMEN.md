# POS /new-sale: carga rápida y búsqueda unificada. Resumen de cierre

Estado al 2026-12-04. Rama `perf/pos-new-sale-fast-load`, **publicada el 2026-12-04 en el PR #588** (base `dev`), que era el PR de la reorganización de settings: ahora reúne los dos trabajos (decisión de Horacio). Nada está mergeado. Diseño: `spec.md`. Etapas y estados: `tasks.md`. Decisiones de producto: `planning/requirements.md`. Mediciones: `planning/measurements.md`. Informes de cada etapa: `reviews/`.

## 1. Qué se hizo y qué se ganó

El POS (`/new-sale`) hacía **11 pedidos de acciones del servidor uno atrás del otro** al abrirse (Next despacha las acciones de a una por cliente, ver `node_modules/next/dist/docs/01-app/02-guides/server-actions.md`), el cobro pedía de nuevo medios de pago, ajustes y número de venta **cada vez que se abría**, y una búsqueda hacía tres pedidos.

Medido con Chrome, red «Fast 4G», CPU «4x slowdown», sin caché, tienda «Lo de Mauri», sin turno abierto, escritorio, tres pasadas por lado (`planning/measurements.md`):

| | Código original | Etapas 3 y 4 | Con la etapa 2 |
|---|---|---|---|
| Pedidos de acciones al abrir `/new-sale` | 11 | 11 | **5** |
| Arranca el primer pedido | 19,1 s | 10,4 s | 5,7 s |
| Termina el último pedido | **39,3 s** | 18,5 s | **10,3 s** (74 % menos) |

Sin límites de red ni CPU (misma máquina) la diferencia no se ve: M1 queda en 11 y el TTFB de `/new-sale` y `/dashboard` no cambia de forma afirmable. **Sin medir todavía:** las etapas 5, 6 y 9 (JavaScript inicial, una búsqueda, cobro sin pedidos), M2 y M3 (cuándo se ve la grilla y se puede vender), M1 en teléfono y con turno abierto, y el modo «Obligatorio».

## 2. Etapas

Todas implementadas, revisadas (`feature-code-reviewer`), con tests (`feature-tester`) y commiteadas. **Ninguna tiene la prueba manual completa**; Horacio probó el POS como dueño y como empleado con `can_create_orders` (medios, Top productos, número de venta, búsqueda, monto mínimo, cobro) y reportó que funciona.

| Etapa | Qué hace | Commits (código) | Falta |
|---|---|---|---|
| 4 | `PrivateShell` pide en paralelo lo independiente | `a5faa8080` | prueba manual; aviso a Arturo |
| 3 | Widgets diferidos hasta que la grilla está lista; `loading.tsx` con skeleton | `7804f3cd2` | prueba manual |
| 8 | Ajustes de checkout legibles para el empleado con `can_create_orders`, sin escribir al leer | `9b6136203` | prueba manual (sin ajustes guardados, sin red); aviso a Arturo |
| 8b | Medios de pago de la sucursal para el empleado; estados `error` y `offline` con «Reintentar» (Q10, Q11) | `435c3fcc0` | prueba manual; aviso a Arturo |
| 6 | Búsqueda unificada: 1 pedido con campaña y stock (Q6: sin acceso, lista vacía) | `04e12da08` | prueba manual; M4 |
| 1 | Servidor del arranque; control de acceso en Top productos y número de venta (Q2); `getMyCashShiftService` | `dbfda2cdd` | prueba manual; aviso a Horacio |
| 2 | Cliente del arranque: proveedor único, selectores, semilla del turno de caja | `d198dd1fb` | prueba manual en tienda «Obligatorio» con y sin turno; aviso a Horacio |
| 5 | Diálogos y cajones a demanda (`dynamic`) con precarga en inactividad | `841822ff2` | prueba manual (red cortada en los dos órdenes); M6 |
| 9a | Sección de medios de pago en `getPosStoreDataAction` (un pedido para tres datos) | `919e2139b` | prueba manual (sin cambio visible) |
| 9b | Precarga de los datos del cobro: el diálogo abre con **cero pedidos** (Q12 a Q16) | `b6a738c61` | prueba manual (19 pasos) |

Sin cambios de esquema, sin migraciones y sin tocar versiones de Prisma. Tests: unos 550 casos nuevos o reescritos en las etapas 8 a 9b (más los de las etapas 3 y 4), todos verdes al cerrar cada etapa; `bunx tsc --noEmit` sin errores en cada etapa.

## 3. Cómo se mergea (decidido)

**Decisión de Horacio (2026-12-04): un solo PR con todos los commits juntos, el #588 ya abierto.** La rama no quedó en el orden de merge del plan (se trabajó en 4, 3, 8, 8b, 6, 1, 2, 5, 9a, 9b, y la 2 está escrita sobre la 6), así que separar por etapas habría exigido `cherry-pick` y resolver conflictos; con un solo PR no hace falta.

Qué quedó publicado: 45 commits subidos con un push normal (`ee459d947..257a53d3f`, sin forzar); el PR pasó de 29 a 74 commits y a unos 300 archivos (`+23.401 -1.864`). Se actualizaron el título y la descripción (los dos trabajos, la tabla de etapas, las zonas compartidas y lo que falta). Una simulación de merge contra `dev` (5 commits por delante) no mostró conflictos.

Consecuencias a tener presentes:
- **Se pierde el PR revertible de las etapas 1 y 2.** Revertir por partes se hace con `git revert` de los commits de cada etapa (sección 8), no revirtiendo el PR entero.
- **Revisión más pesada:** son dos temas sin relación en un mismo PR. La descripción los separa; si Arturo lo pide, la alternativa es un PR apilado (rama nueva con base en `perf/pos-new-sale-fast-load`).
- **Vercel:** el check de Vercel falla en este PR con «Git author HoracioGutierrez must have access to the project on Vercel to create deployments». **Ya fallaba antes de este trabajo** (en `ee459d947`), así que no hay vista previa desplegada del PR; no es causado por estos cambios.

## 4. Avisos pendientes antes de mergear

| A quién | Por qué | Archivos |
|---|---|---|
| **Arturo** | Etapa 4: afecta a todas las pantallas privadas | `features/layout/components/private-shell.tsx` |
| **Arturo** | Etapas 8, 8b y 9: el POS deja de usar `getStoreCheckoutSettingsAction`, `getBranchPaymentMethodsAction` y `getMainBranchPaymentMethodsAction`; importa datos de `features/stores/data/` y un tipo, **sin editar ningún archivo de `features/stores/`** | `features/sales/actions/`, `features/sales/data/` |
| **Arturo** | Tres claves nuevas | `messages/es.json`, `messages/en.json` (`checkout.methodsError`, `methodsOffline`, `methodsRetry`) |
| **Arturo** | Cambios de comportamiento: Q2 (acceso en Top productos y número de venta) y Q6 (búsqueda sin acceso devuelve lista vacía) | `get-top-products.action.ts`, `get-last-sale-number.action.ts`, `search-pos-products.action.ts` |
| **Horacio** | Etapas 1 y 2: zona de cajas. Sin `seed`, `use-my-cash-shift.ts` se comporta como siempre | `features/cash-registers/services/get-my-cash-shift.service.ts` (nuevo), `actions/get-my-cash-shift.action.ts`, `hooks/use-my-cash-shift.ts`, `context/pos-cash-shift-context.tsx`, `types/cash-registers.types.ts` |
| **Quien tome R-15** (link de pago) | Etapas 5, 8b y 9b tocan el montaje y el contenido del cobro: el checkout se monta como `{mountCheckout && <PosCheckoutFormDialog/>}`; el diálogo lee del `PosPaymentMethodsProvider`; «Cobrar» dispara `ensureFresh` | `pos-page-content.tsx`, `pos-checkout-footer.tsx`, `checkout-form/pos-checkout-form-content.tsx`, `payment-item.tsx`, `checkout-single-step.tsx` |

Textos listos para pegar en los avisos: ver la conversación del 2026-12-04 (resumen para Arturo y para Horacio); los datos de arriba son los mismos.

## 5. Pruebas manuales pendientes (lo mínimo)

Detalle completo en `reviews/stage-<k>-tests-1.md`. Lo imprescindible:

1. **Modo «Obligatorio»** (etapa 2): sin turno dice «Para vender, abrí una caja»; con turno se ve la grilla sin spinner; cambio de tienda en «Obligatorio»; servidor caído (el POS muestra «Crear tienda» y no queda un spinner eterno).
2. **Empleado:** con `can_create_orders` ve ajustes, medios habilitados, Top productos, número de venta y búsqueda; sin `can_create_orders` no ve la tienda ni productos.
3. **Tienda sin ajustes guardados:** el POS y el cobro funcionan con los valores por defecto y **no aparece una fila nueva** en `store_checkout_settings`.
4. **Cobro (9b):** al abrirlo tras la precarga no hay pedidos; cerrar y reabrir no pide; un medio apagado por el dueño desaparece tras 10 minutos o al ser rechazado; la seña por defecto en «Reservar» no se pisa; el efectivo apagado no queda en la fila; el número de venta sube tras cobrar.
5. **Sin red:** cobrar en efectivo entra a la cola; con la lista cargada el cobro abre con la última lista real; con la grilla lista y unos segundos de espera, cortar la red y abrir el cobro y la cola no cae el POS.
6. **Competencia en la fila de acciones:** una búsqueda mientras corre la precarga no debería demorar notablemente (paso 15 de la 9b).
7. **Mediciones que faltan:** M2, M3, M4, M6, M1 con turno y en teléfono.

## 6. Hallazgos abiertos

| # | Hallazgo | Dónde | Gravedad |
|---|---|---|---|
| 1 | Si la red se corta en los primeros segundos, antes de la precarga, y se abre el cobro, la descarga del componente falla y el error llega al límite de error de la página (el POS se cae). Red de seguridad posible: límite de error local con aviso y «Reintentar» | etapa 5 | Residual, bajo |
| 2 | `reloadBranches` deja `status = 'error'` aunque las sucursales lleguen bien si la tienda quedó en error: el «Reintentar» del diálogo de abrir caja no se recupera en ese caso | etapa 2 | Menor |
| 3 | 4 casos fallan en `__tests__/features/cash-registers/supplier-payment-surfaces.test.tsx` (pantalla de administración de cajas). No importa nada de estos cambios; **sin confirmar** que ya fallaran antes | cajas | Menor, sin confirmar |
| 4 | Los dbtests de las etapas 8, 8b, 6, 1 y 9a están escritos y **no corridos** (falta `TEST_DATABASE_URL`). El filtro de stock por sucursal de la búsqueda solo lo cubre el dbtest | varias | Pendiente |
| 5 | `getPosCheckoutSettingsAction`, `getLastSaleNumberAction` y `getPosPaymentMethodsAction` quedan sin llamadores de cliente. Se dejaron con sus tests; limpieza aparte | etapas 8b y 9 | Limpieza |
| 6 | `getStoreBranchesAction` es pública (la usa la tienda pública) y manda la fila entera de `Branch` | etapa 1 | Para la etapa 7 |
| 7 | La lista de tiendas dice «Crear tienda» si falla la red; `getCheckoutSettingsData` escribe al leer (para los demás llamadores); `findUserPosStoresData` no filtra `isEnabled`; hay dos `useIsMobile`; el detalle de orden tiene la misma restricción de dueño para ajustes y medios (Q9) | varias | Para la etapa 7 |
| 8 | Firefox: el login con Google mostró `Error in input stream` al hacer clic (no se reprodujo en Chrome). Sin investigar; ajeno a este trabajo | `GoogleAuthButton` | A verificar |
| 9 | Caso residual D24: si llegan en el mismo render una lista nueva de medios y un cambio de total, se pierde la re-propuesta de la seña de ese cambio (el medio queda bien y el monto es editable) | etapa 9b | Aceptado |
| 10 | Con el fiado pausado (`ACCOUNT_PAYMENT_AVAILABLE = false`) la reconciliación de filas no lo contempla; hay que sumar el caso al reactivarlo | etapa 9b | Nota |

## 7. Lo que queda por hacer (etapa 7 y cierre)

- **Etapa 7 (índices y medición final):** `EXPLAIN (ANALYZE, BUFFERS)` de la búsqueda con 5.000 y 20.000 productos en la base de pruebas local, y decidir si hace falta un índice (hoy no hay evidencia de que haga falta). Necesita la base de pruebas levantada (R-02 de la hoja de ruta).
- **Documentación en zonas compartidas, para después de los avisos** (textos listos abajo).

### 7.1 Textos para `agent-os/audits/launch-roadmap-2026-11.md` (zona de Arturo: avisarle antes de pegarlos)

Agregar al final de la celda «Estado» de cada fila:

- **R-11** (últimas órdenes): «**2026-12-04 (`perf/pos-new-sale-fast-load`, sin mergear):** el widget de últimas órdenes y «Top productos» ahora esperan a que la grilla esté lista antes de pedir (etapa 3) y no piden en pantallas menores a 1024 px; siguen recargando tras cada venta, al cambiar de turno y al cambiar de tienda.»
- **R-12** (preguntar sucursal o tienda): «**2026-12-04 (`perf/pos-new-sale-fast-load`, sin mergear):** tienda, sucursal, número de venta, ajustes de checkout y turno de caja llegan en **un solo pedido de arranque** (`PosStartupProvider`, etapas 1 y 2) y los selectores leen de ahí; la tienda recordada ya no se pisa cuando el arranque salta a otra tienda. Con red lenta, 11 pedidos pasaron a 5 y el último termina a la cuarta parte del tiempo (medido en `planning/measurements.md`).»
- **R-16** (apertura y cierre de caja): «**2026-12-04 (`perf/pos-new-sale-fast-load`, sin mergear):** el turno de caja de la tienda recordada llega dentro del pedido de arranque del POS (opción `seed` de `useMyCashShift`; sin `seed` el comportamiento es el de siempre); el cuerpo de `getMyCashShiftAction` se movió a `getMyCashShiftService`. En modo «Obligatorio», si el arranque o el cambio de tienda falla, la puerta se abre. Falta la prueba manual en una tienda «Obligatorio».»
- **R-18, parte POS** (catálogo grande): «**2026-12-04 (`perf/pos-new-sale-fast-load`, sin mergear):** la búsqueda del POS es **un pedido** con precio de campaña y stock (antes tres) y ya no pide precios y stock por separado (etapa 6). La búsqueda de texto cubre nombre, descripción, slug, SKU y código de barras, con las mismas reglas que antes; la medición con 5.000 y 20.000 productos (etapa 7) está pendiente y necesita R-02.»

### 7.2 Hallazgos para `agent-os/specs/2026-11-10-cajas/HALLAZGOS.md` (zona de cajas: avisar a Horacio)

Los hallazgos 3, 6 y 7 de la sección 6 de este documento, más: «`useMyCashShift` ahora acepta una semilla del arranque del POS; si se agregan nuevos llamadores del hook hay que decidir si pasan semilla (ver `reviews/stage-2-code-review-1.md`).»

### 7.3 Historial de `agent-os/refactor-log.md`

El **catálogo** ya tiene la fila del cobro (se agregó en la etapa 9b: «Medios de pago, ajustes y número de venta del cobro del POS» → `usePosCheckoutData`). **Faltan** dos cosas, al mergear (regla de `AGENTS.md`): una fila de catálogo «si necesitás cargar los datos de arranque del POS (tiendas, sucursales, turno, ajustes, número de venta), usá `usePosStartup`» y una fila del **historial por versión**: «carga del POS: arranque en un pedido (`PosStartupProvider`), widgets diferidos, diálogos a demanda con precarga, búsqueda unificada y precarga de los datos del cobro; reemplaza los pedidos propios de `PosStoreSelector`, `PosBranchSelector`, `usePosBranchesState`, `usePosSaleNumber`, `useMyCashShift`, el efecto de ajustes de `PosPageContent` y los tres pedidos del diálogo de cobro.»

## 8. Cómo revertir

- **Todo:** `git revert` de los commits de código de la rama (los `perf:`), o no mergear la rama.
- **Por etapa:** cada etapa tiene sus commits de código, tests y documentación separados (tabla de la sección 2). Revertir la 9 (`b6a738c61`, `919e2139b`) devuelve el cobro a pedir sus propios datos; revertir la 5 (`841822ff2`) vuelve a cargar los diálogos junto con la página; revertir 1 y 2 (`dbfda2cdd`, `d198dd1fb`) vuelve a los pedidos propios de cada selector. Ojo con el orden: la 9 depende de la 2, la 5 y la 1; la 2 depende de la 1.
- **Cajas:** sin `seed`, `use-my-cash-shift.ts` se comporta como antes, así que la zona de cajas no cambia si el POS no pasa la semilla.
